from app.schemas.runs import (
    HumanRunAccepted,
    HumanRunCreate,
    InterruptPayload,
    ReviewSubmit,
    RunView,
)
from app.services.run_service import RunService


def create_run(
    service: RunService, body: HumanRunCreate, request_id: str
) -> HumanRunAccepted:
    view, payload = service.create_human_run({"topic": body.topic}, request_id)
    return _accepted(view, payload)


def submit_review(
    service: RunService, run_id: str, body: ReviewSubmit, request_id: str
) -> HumanRunAccepted:
    view, payload = service.submit_review(
        run_id, body.approved, body.feedback, request_id
    )
    return _accepted(view, payload)


def _accepted(view: RunView, payload: dict | None) -> HumanRunAccepted:
    return HumanRunAccepted(
        run_id=view.run_id,
        workflow=view.workflow,
        status=view.status,
        interrupt=InterruptPayload(**payload) if payload else None,
    )
