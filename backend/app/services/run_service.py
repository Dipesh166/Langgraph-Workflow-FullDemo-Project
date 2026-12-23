"""Run lifecycle: create, enqueue, read status and result."""
import logging
import time
import uuid
from collections.abc import Callable

from langgraph.types import Command

from app.core.exceptions import (
    RunFailedError,
    RunNotFoundError,
    RunNotWaitingError,
    WorkflowNotFoundError,
)
from app.repository.run_repository import RunRepository, RunRecord
from app.schemas.common import RunStatus
from app.schemas.runs import RunView
from app.services.worker import RunJob, Worker
from app.workflows import conditional_rag, human_loop, iterative, parallel, sequential

logger = logging.getLogger(__name__)

# how long a sync handler may block waiting for the graph to interrupt
HUMAN_WAIT_SECONDS = 180.0


def _sequential_state(inputs: dict) -> dict:
    return {"raw_input": inputs["raw_text"]}


def _parallel_state(inputs: dict) -> dict:
    return {"raw_text": inputs["raw_text"]}


def _conditional_state(inputs: dict) -> dict:
    return {"programme": inputs["programme"], "messages": [("human", inputs["query"])]}


def _iterative_state(inputs: dict) -> dict:
    return {"topic": inputs["topic"], "messages": [], "attempt": 0, "final_post": ""}


def _human_state(inputs: dict) -> dict:
    return {
        "topic": inputs["topic"],
        "messages": [],
        "draft": "",
        "attempt": 0,
        "verdict": "",
        "review_feedback": "",
        "final_post": "",
    }


# workflow name -> (graph builder, request inputs -> initial graph state)
_WORKFLOWS: dict[str, tuple[Callable[[], object], Callable[[dict], dict]]] = {
    "sequential": (sequential.build_sequential_graph, _sequential_state),
    "parallel": (parallel.build_parallel_graph, _parallel_state),
    "conditional": (conditional_rag.build_conditional_graph, _conditional_state),
    "iterative": (iterative.build_iterative_graph, _iterative_state),
    "human": (human_loop.build_human_graph, _human_state),
}


class RunService:
    def __init__(self, repository: RunRepository, worker: Worker) -> None:
        self._repository = repository
        self._worker = worker

    def start_worker(self) -> None:
        self._worker.start()

    def stop_worker(self) -> None:
        self._worker.stop()

    def create_run(self, workflow: str, inputs: dict, request_id: str = "-") -> RunView:
        spec = _WORKFLOWS.get(workflow)
        if spec is None:
            raise WorkflowNotFoundError(workflow)
        build_graph, to_state = spec

        run_id = uuid.uuid4().hex
        record = self._repository.create(run_id, workflow)
        self._worker.enqueue(
            RunJob(
                run_id=run_id,
                workflow=workflow,
                request_id=request_id,
                build_graph=build_graph,
                initial_state=to_state(inputs),
                # only the human graph is checkpointed; it resumes by thread_id
                thread_id=run_id if workflow == "human" else None,
            )
        )
        logger.info("enqueued %s run %s", workflow, run_id)
        return self._to_view(record)

    def get_run(self, run_id: str) -> RunView:
        record = self._repository.get(run_id)
        if record is None:
            raise RunNotFoundError(run_id)
        return self._to_view(record)

    def create_human_run(
        self, inputs: dict, request_id: str = "-"
    ) -> tuple[RunView, dict | None]:
        """Enqueue and block until the graph hits its first interrupt."""
        view = self.create_run("human", inputs, request_id)
        return self._await_human(view.run_id)

    def submit_review(
        self, run_id: str, approved: bool, feedback: str, request_id: str = "-"
    ) -> tuple[RunView, dict | None]:
        """Resume a paused graph with the human verdict; blocks to the next interrupt."""
        record = self._repository.get(run_id)
        if record is None:
            raise RunNotFoundError(run_id)
        if record.status is not RunStatus.WAITING_FOR_HUMAN:
            raise RunNotWaitingError(run_id, record.status)
        # back to queued so the wait loop cannot match the stale waiting status
        self._repository.update(run_id, status=RunStatus.QUEUED, interrupt=None)
        self._worker.enqueue(
            RunJob(
                run_id=run_id,
                workflow=record.workflow,
                request_id=request_id,
                build_graph=human_loop.build_human_graph,
                initial_state={},
                thread_id=run_id,
                resume=Command(resume={"approved": approved, "feedback": feedback}),
            )
        )
        logger.info("enqueued human resume for run %s", run_id)
        return self._await_human(run_id)

    def _await_human(self, run_id: str) -> tuple[RunView, dict | None]:
        deadline = time.monotonic() + HUMAN_WAIT_SECONDS
        while True:
            record = self._repository.get(run_id)
            if record is None:
                raise RunNotFoundError(run_id)
            if record.status in (
                RunStatus.WAITING_FOR_HUMAN,
                RunStatus.COMPLETED,
                RunStatus.FAILED,
            ):
                if record.status is RunStatus.FAILED:
                    raise RunFailedError(run_id, record.error)
                return self._to_view(record), record.interrupt
            if time.monotonic() >= deadline:
                logger.warning("human wait timed out for run %s", run_id)
                return self._to_view(record), record.interrupt
            time.sleep(0.05)

    @staticmethod
    def _to_view(record: RunRecord) -> RunView:
        return RunView(
            run_id=record.run_id,
            workflow=record.workflow,
            status=record.status,
            state=_public_state(record.state),
            error=record.error,
        )


def _public_state(state: dict) -> dict:
    """Workflow fields only - messages and interrupts are internal plumbing."""
    return {
        key: _json_safe(value)
        for key, value in state.items()
        if key not in ("messages", "__interrupt__")
    }


def _json_safe(value):
    if value is None or isinstance(value, (str, int, float, bool)):
        return value
    if isinstance(value, dict):
        return {str(key): _json_safe(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [_json_safe(item) for item in value]
    return str(value)


repository = RunRepository()
worker = Worker(repository)
run_service = RunService(repository, worker)
