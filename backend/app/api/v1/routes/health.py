from fastapi import APIRouter, Request

from app.controllers import health_controller

router = APIRouter(tags=["health"])


@router.get("/health")
def get_health(request: Request) -> dict:
    """Liveness probe: service status and whether the model is loaded."""
    return health_controller.get_health(
        model_loaded=getattr(request.app.state, "model_loaded", False)
    )
