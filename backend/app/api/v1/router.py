from fastapi import APIRouter

from app.api.v1.routes import (
    conditional,
    human,
    iterative,
    parallel,
    runs,
    sequential,
)

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(runs.router)
api_router.include_router(sequential.router)
api_router.include_router(parallel.router)
api_router.include_router(conditional.router)
api_router.include_router(iterative.router)
api_router.include_router(human.router)
