from fastapi import APIRouter, Depends, status

from app.api.deps import get_request_id, get_run_service
from app.controllers import parallel_controller
from app.schemas.runs import ParallelRunCreate, RunQueued
from app.services.run_service import RunService

router = APIRouter(tags=["parallel"])


@router.post(
    "/parallel/runs",
    status_code=status.HTTP_202_ACCEPTED,
    response_model=RunQueued,
)
def create_parallel_run(
    body: ParallelRunCreate,
    service: RunService = Depends(get_run_service),
    request_id: str = Depends(get_request_id),
) -> RunQueued:
    """Queue the 3-way safety fan-out; poll GET /api/v1/runs/{run_id}."""
    return parallel_controller.create_run(service, body, request_id)
