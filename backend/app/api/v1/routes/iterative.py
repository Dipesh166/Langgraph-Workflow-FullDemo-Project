from fastapi import APIRouter, Depends, status

from app.api.deps import get_request_id, get_run_service
from app.controllers import iterative_controller
from app.schemas.runs import IterativeRunCreate, RunQueued
from app.services.run_service import RunService

router = APIRouter(tags=["iterative"])


@router.post(
    "/iterative/runs",
    status_code=status.HTTP_202_ACCEPTED,
    response_model=RunQueued,
)
def create_iterative_run(
    body: IterativeRunCreate,
    service: RunService = Depends(get_run_service),
    request_id: str = Depends(get_request_id),
) -> RunQueued:
    """Queue a writer/reviewer run; poll GET /api/v1/runs/{run_id}."""
    return iterative_controller.create_run(service, body, request_id)
