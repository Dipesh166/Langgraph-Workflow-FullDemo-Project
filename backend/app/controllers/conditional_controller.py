from app.schemas.runs import ConditionalRunCreate, RunQueued
from app.services.run_service import RunService


def create_run(
    service: RunService, body: ConditionalRunCreate, request_id: str
) -> RunQueued:
    view = service.create_run(
        "conditional",
        {"query": body.query, "programme": body.programme},
        request_id,
    )
    return RunQueued(run_id=view.run_id, workflow=view.workflow, status=view.status)
