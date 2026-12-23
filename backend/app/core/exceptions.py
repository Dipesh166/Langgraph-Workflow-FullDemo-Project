import logging

from fastapi import FastAPI, HTTPException
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.requests import Request

from app.core.logging import request_id_var
from app.schemas.common import ErrorDetail, ErrorEnvelope

logger = logging.getLogger(__name__)


class AppError(Exception):
    """Base error carrying an HTTP status and a machine-readable code."""

    status_code = 500
    code = "internal_error"

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


class RunNotFoundError(AppError):
    status_code = 404
    code = "run_not_found"

    def __init__(self, run_id: str) -> None:
        super().__init__(f"Run '{run_id}' not found")


class WorkflowNotFoundError(AppError):
    status_code = 404
    code = "workflow_not_found"

    def __init__(self, workflow: str) -> None:
        super().__init__(f"Workflow '{workflow}' is not registered")


class RunNotWaitingError(AppError):
    status_code = 409
    code = "run_not_waiting"

    def __init__(self, run_id: str, status: str) -> None:
        super().__init__(
            f"Run '{run_id}' is not waiting for a human review (status: {status})"
        )


class RunFailedError(AppError):
    status_code = 500
    code = "run_failed"

    def __init__(self, run_id: str, message: str | None = None) -> None:
        super().__init__(message or f"Run '{run_id}' failed")


def _envelope(code: str, message: str, request_id: str | None = None) -> dict:
    envelope = ErrorEnvelope(
        error=ErrorDetail(
            code=code,
            message=message,
            request_id=request_id or request_id_var.get(),
        )
    )
    return envelope.model_dump()


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def handle_app_error(request: Request, exc: AppError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code, content=_envelope(exc.code, exc.message)
        )

    # FastAPI's HTTPException subclasses Starlette's, but routing errors
    # (404/405) raise the Starlette class - register both keys
    @app.exception_handler(StarletteHTTPException)
    @app.exception_handler(HTTPException)
    async def handle_http_error(request: Request, exc: HTTPException) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content=_envelope(f"http_{exc.status_code}", str(exc.detail)),
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(
        request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        details = "; ".join(
            f"{'.'.join(str(part) for part in err['loc'])}: {err['msg']}"
            for err in exc.errors()[:5]
        )
        return JSONResponse(
            status_code=422, content=_envelope("validation_error", details)
        )

    @app.exception_handler(Exception)
    async def handle_unexpected(request: Request, exc: Exception) -> JSONResponse:
        logger.error(
            "unhandled error on %s %s",
            request.method,
            request.url.path,
            exc_info=exc,
        )
        # this handler runs outside RequestIdMiddleware: read the id from
        # scope state and set the response header ourselves
        request_id = getattr(request.state, "request_id", None)
        return JSONResponse(
            status_code=500,
            content=_envelope(
                "internal_error", "Unexpected server error", request_id
            ),
            headers={"X-Request-ID": request_id or request_id_var.get()},
        )
