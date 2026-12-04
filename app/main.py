import asyncio
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.router import api_router
from app.core.config import settings
from app.core.exceptions import register_exception_handlers
from app.core.logging import configure_logging
from app.core.middleware import RequestLoggingMiddleware
from app.core.openapi import APP_DESCRIPTION, OPENAPI_TAGS
from app.services.notifications import notification_scheduler
from app.services.skill_extractor import get_skill_extractor
from app.services.subscribers import get_subscriber_store
from app.services.storage import get_storage_service


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    get_storage_service()
    get_subscriber_store()
    if settings.preload_extractor:
        get_skill_extractor()
    stop = asyncio.Event()
    task = None
    if settings.notify_scheduler_enabled and settings.environment.lower() != "test":
        task = asyncio.create_task(notification_scheduler(stop))
    yield
    stop.set()
    if task is not None:
        await task


def create_app() -> FastAPI:
    configure_logging()
    application = FastAPI(
        title=settings.app_name,
        description=APP_DESCRIPTION.strip(),
        version="0.2.0",
        debug=settings.debug,
        lifespan=lifespan,
        openapi_tags=OPENAPI_TAGS,
        docs_url="/docs",
        redoc_url="/redoc",
    )
    application.add_middleware(RequestLoggingMiddleware)
    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_allow_origins,
        allow_origin_regex=None if settings.is_development else (settings.cors_origin_regex or None),
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    register_exception_handlers(application)
    application.include_router(api_router, prefix=settings.api_prefix)
    return application


app = create_app()
