"""Shared FastAPI dependencies."""
from app.core.logging import request_id_var
from app.services.run_service import RunService, run_service


def get_run_service() -> RunService:
    """Singleton service owning the repository and the background worker."""
    return run_service


def get_request_id() -> str:
    """Current request id set by RequestIdMiddleware (for worker log correlation)."""
    return request_id_var.get()
