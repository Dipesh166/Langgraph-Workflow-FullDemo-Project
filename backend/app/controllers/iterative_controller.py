from app.schemas.runs import IterativeRunCreate, RunQueued
from app.services.run_service import RunService


def create_run(
    service: RunService, body: IterativeRunCreate, request_id: str
) -> RunQueued:
    view = service.create_run("iterative", {"topic": body.topic}, request_id)
    return RunQueued(run_id=view.run_id, workflow=view.workflow, status=view.status)
