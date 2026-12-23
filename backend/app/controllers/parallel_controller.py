from app.schemas.runs import ParallelRunCreate, RunQueued
from app.services.run_service import RunService


def create_run(
    service: RunService, body: ParallelRunCreate, request_id: str
) -> RunQueued:
    view = service.create_run("parallel", {"raw_text": body.raw_text}, request_id)
    return RunQueued(run_id=view.run_id, workflow=view.workflow, status=view.status)
