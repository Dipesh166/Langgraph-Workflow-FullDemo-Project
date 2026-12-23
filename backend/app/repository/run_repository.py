"""In-memory run records - the swap point for a real database."""
import threading
from dataclasses import dataclass, field, replace

from app.schemas.common import RunStatus


@dataclass
class RunRecord:
    run_id: str
    workflow: str
    status: RunStatus = RunStatus.QUEUED
    state: dict = field(default_factory=dict)
    error: str | None = None
    interrupt: dict | None = None


class RunRepository:
    """Thread-safe CRUD over a dict; the only write path for run records."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._records: dict[str, RunRecord] = {}

    def create(self, run_id: str, workflow: str) -> RunRecord:
        record = RunRecord(run_id=run_id, workflow=workflow)
        with self._lock:
            self._records[run_id] = record
        return replace(record)

    def get(self, run_id: str) -> RunRecord | None:
        """Returns a copy so readers never race the worker's writes."""
        with self._lock:
            record = self._records.get(run_id)
        return replace(record) if record else None

    def update(self, run_id: str, **fields) -> RunRecord | None:
        with self._lock:
            record = self._records.get(run_id)
            if record is None:
                return None
            for key, value in fields.items():
                setattr(record, key, value)
            return replace(record)
