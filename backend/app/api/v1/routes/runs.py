from fastapi import APIRouter, Depends, Path

from app.api.deps import get_run_service
from app.controllers import run_controller
from app.schemas.runs import RunView
from app.services.run_service import RunService

router = APIRouter(tags=["runs"])


@router.get("/runs/{run_id}", response_model=RunView)
def get_run(
    run_id: str = Path(description="Run identifier returned on create"),
    service: RunService = Depends(get_run_service),
) -> RunView:
    """Poll a run's status, state and error (shared by every workflow)."""
    return run_controller.get_run(service, run_id)
