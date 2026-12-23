import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import api_router
from app.api.v1.routes import health
from app.core.config import get_settings
from app.core.exceptions import register_exception_handlers
from app.core.logging import setup_logging
from app.middleware.request_id import RequestIdMiddleware
from app.middleware.timing import TimingMiddleware
from app.services.run_service import run_service
from app.workflows import conditional_rag, llm

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    llm.initialize(settings)
    conditional_rag.initialize(settings)
    app.state.model_loaded = llm.is_loaded()
    run_service.start_worker()
    logger.info("model and retrievers ready")
    yield
    run_service.stop_worker()  # drains queued runs before teardown
    llm.release()
    logger.info("shutdown complete")


def create_app() -> FastAPI:
    settings = get_settings()
    setup_logging(settings.log_level)

    app = FastAPI(
        title=settings.app_name,
        version="0.1.0",
        lifespan=lifespan,
    )
    register_exception_handlers(app)

    # innermost: preflights and errors still get request-id + access logs
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_methods=["*"],
        allow_headers=["*"],
        expose_headers=["X-Request-ID"],
        allow_credentials=False,
    )
    # Starlette: the last middleware added is the outermost one
    app.add_middleware(TimingMiddleware)
    app.add_middleware(RequestIdMiddleware)

    app.include_router(health.router)
    app.include_router(api_router)
    return app


app = create_app()
