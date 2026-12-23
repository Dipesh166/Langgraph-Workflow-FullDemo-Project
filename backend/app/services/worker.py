"""Single background worker executing queued graph runs."""
import logging
import queue
import threading
from collections.abc import Callable
from dataclasses import dataclass

from app.core.logging import request_id_var
from app.repository.run_repository import RunRepository
from app.schemas.common import RunStatus

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class RunJob:
    run_id: str
    workflow: str
    request_id: str
    build_graph: Callable[[], object]
    initial_state: dict
    thread_id: str | None = None
    resume: object | None = None


class Worker:
    """One FIFO thread - blocking graph.invoke never touches the event loop."""

    def __init__(self, repository: RunRepository) -> None:
        self._repository = repository
        self._queue: queue.Queue[RunJob | None] = queue.Queue()
        self._thread: threading.Thread | None = None

    def start(self) -> None:
        if self._thread and self._thread.is_alive():
            return
        self._thread = threading.Thread(
            target=self._loop, name="run-worker", daemon=True
        )
        self._thread.start()
        logger.info("run worker started")

    def enqueue(self, job: RunJob) -> None:
        self._queue.put(job)

    def stop(self, timeout: float = 120.0) -> None:
        """Sentinel queues behind pending jobs, so the queue drains first."""
        if not self._thread or not self._thread.is_alive():
            return
        self._queue.put(None)
        self._thread.join(timeout=timeout)
        if self._thread.is_alive():
            logger.warning(
                "worker still busy after %.0fs stop timeout; abandoning queue",
                timeout,
            )

    def _loop(self) -> None:
        while True:
            job = self._queue.get()
            if job is None:
                break
            self._execute(job)
        logger.info("queue drained; run worker stopped")

    def _execute(self, job: RunJob) -> None:
        request_id_var.set(job.request_id)
        self._repository.update(job.run_id, status=RunStatus.RUNNING)
        logger.info("workflow %s started", job.workflow)
        config = {"configurable": {"thread_id": job.thread_id}} if job.thread_id else None
        try:
            graph = job.build_graph()
            if job.resume is not None:
                final_state = graph.invoke(job.resume, config=config)
            else:
                final_state = graph.invoke(job.initial_state, config=config)
        except Exception as exc:  # worker crash -> failed + message, queue lives on
            logger.exception("workflow %s failed", job.workflow)
            self._repository.update(
                job.run_id,
                status=RunStatus.FAILED,
                error=str(exc) or exc.__class__.__name__,
            )
            return
        if isinstance(final_state, dict) and final_state.get("__interrupt__"):
            payload = _interrupt_payload(final_state["__interrupt__"])
            self._repository.update(
                job.run_id,
                status=RunStatus.WAITING_FOR_HUMAN,
                state=final_state,
                interrupt=payload,
            )
            logger.info("workflow %s waiting for human", job.workflow)
            return
        self._repository.update(
            job.run_id,
            status=RunStatus.COMPLETED,
            state=final_state,
            interrupt=None,
        )
        logger.info("workflow %s completed", job.workflow)


def _interrupt_payload(interrupts) -> dict:
    """First interrupt's value = the payload the graph passed to interrupt()."""
    first = interrupts[0] if isinstance(interrupts, (list, tuple)) else interrupts
    value = getattr(first, "value", first)
    return value if isinstance(value, dict) else {"value": value}
