from fastapi import APIRouter, Depends, status

from app.api.deps import get_request_id, get_run_service
from app.controllers import conditional_controller
from app.schemas.runs import ConditionalRunCreate, RunQueued
from app.services.run_service import RunService

router = APIRouter(tags=["conditional"])


@router.post(
    "/conditional/query",
    status_code=status.HTTP_202_ACCEPTED,
    response_model=RunQueued,
)
def create_conditional_query(
    body: ConditionalRunCreate,
    service: RunService = Depends(get_run_service),
    request_id: str = Depends(get_request_id),
) -> RunQueued:
    """Queue classify -> route -> RAG/answer; poll GET /api/v1/runs/{run_id}."""
    return conditional_controller.create_run(service, body, request_id)
