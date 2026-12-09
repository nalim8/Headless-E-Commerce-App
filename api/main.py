"""ASGI entry point: FastAPI storefront API + Django admin in one process.

    uvicorn api.main:app --reload

/api/v1/*   FastAPI (headless storefront API, docs at /docs)
everything else  Django (admin backoffice at /admin)
"""

import os

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "shop.settings")

from django.core.asgi import get_asgi_application  # noqa: E402

# Must run before any model import (it calls django.setup()).
django_app = get_asgi_application()

from django.conf import settings  # noqa: E402
from django.contrib.staticfiles.handlers import ASGIStaticFilesHandler  # noqa: E402
from django.templatetags.static import static  # noqa: E402
from fastapi import FastAPI, Request  # noqa: E402
from fastapi.middleware.cors import CORSMiddleware  # noqa: E402
from fastapi.openapi.docs import get_redoc_html, get_swagger_ui_html  # noqa: E402
from fastapi.responses import HTMLResponse, JSONResponse  # noqa: E402

from api.deps import NotFound  # noqa: E402
from api.routers import cart, catalog, orders  # noqa: E402
from orders.services import CheckoutError  # noqa: E402

app = FastAPI(
    title="Snowboard Shop API",
    version="1.0.0",
    description="Headless storefront API for a snowboard shop. "
    "Catalog and orders are managed in the Django admin at /admin.",
    # Served below with the shop's favicon instead of FastAPI's default.
    docs_url=None,
    redoc_url=None,
)


@app.get("/docs", include_in_schema=False)
async def swagger_ui() -> HTMLResponse:
    return get_swagger_ui_html(
        openapi_url=app.openapi_url, title=f"{app.title} – Docs", swagger_favicon_url=static("favicon.svg")
    )


@app.get("/redoc", include_in_schema=False)
async def redoc() -> HTMLResponse:
    return get_redoc_html(openapi_url=app.openapi_url, title=f"{app.title} – ReDoc", redoc_favicon_url=static("favicon.svg"))

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ALLOWED_ORIGINS,
    allow_origin_regex=settings.CORS_ALLOWED_ORIGIN_REGEX,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(CheckoutError)
def checkout_error_handler(request: Request, exc: CheckoutError) -> JSONResponse:
    content = {"detail": str(exc), "code": exc.code, **exc.extra()}
    return JSONResponse(status_code=exc.status_code, content=content)


@app.exception_handler(NotFound)
def not_found_handler(request: Request, exc: NotFound) -> JSONResponse:
    return JSONResponse(status_code=404, content={"detail": str(exc), "code": exc.code})


# Each router uses DjangoDBRoute (api/deps.py) for DB connection housekeeping.
for router in (catalog.router, cart.router, orders.router):
    app.include_router(router, prefix="/api/v1")

# Django handles everything FastAPI doesn't (admin, static files). Static
# files come from the dev handler in DEBUG and from WhiteNoise otherwise.
app.mount("/", ASGIStaticFilesHandler(django_app) if settings.DEBUG else django_app)
