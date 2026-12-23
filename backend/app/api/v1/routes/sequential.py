from fastapi import APIRouter, Depends, status

from app.api.deps import get_request_id, get_run_service
from app.controllers import sequential_controller
from app.schemas.runs import RunQueued, SequentialRunCreate
from app.services.run_service import RunService

router = APIRouter(tags=["sequential"])


@router.post(
    "/sequential/runs",
    status_code=status.HTTP_202_ACCEPTED,
    response_model=RunQueued,
)
def create_sequential_run(
    body: SequentialRunCreate,
    service: RunService = Depends(get_run_service),
    request_id: str = Depends(get_request_id),
) -> RunQueued:
    """Queue raw text -> edit -> script; poll GET /api/v1/runs/{run_id}."""
    return sequential_controller.create_run(service, body, request_id)
