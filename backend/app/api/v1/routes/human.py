from fastapi import APIRouter, Depends, status

from app.api.deps import get_request_id, get_run_service
from app.controllers import human_controller
from app.schemas.runs import HumanRunAccepted, HumanRunCreate, ReviewSubmit
from app.services.run_service import RunService

router = APIRouter(tags=["human"])


@router.post(
    "/human/runs",
    status_code=status.HTTP_202_ACCEPTED,
    response_model=HumanRunAccepted,
)
def create_human_run(
    body: HumanRunCreate,
    service: RunService = Depends(get_run_service),
    request_id: str = Depends(get_request_id),
) -> HumanRunAccepted:
    """Run until the graph interrupts; returns the draft awaiting review."""
    return human_controller.create_run(service, body, request_id)


@router.post(
    "/human/runs/{run_id}/review",
    status_code=status.HTTP_202_ACCEPTED,
    response_model=HumanRunAccepted,
)
def submit_human_review(
    run_id: str,
    body: ReviewSubmit,
    service: RunService = Depends(get_run_service),
    request_id: str = Depends(get_request_id),
) -> HumanRunAccepted:
    """Resume with approve/reject; returns the next interrupt or completion."""
    return human_controller.submit_review(service, run_id, body, request_id)
