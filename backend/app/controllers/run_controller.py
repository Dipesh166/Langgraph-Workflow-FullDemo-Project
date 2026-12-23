from app.schemas.runs import RunView
from app.services.run_service import RunService


def get_run(service: RunService, run_id: str) -> RunView:
    return service.get_run(run_id)
