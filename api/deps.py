import functools
from collections.abc import Callable
from uuid import UUID

from django.db import close_old_connections
from fastapi.routing import APIRoute

from orders.models import Cart
from orders.services import CartNotFound


def with_django_db[**P, R](func: Callable[P, R]) -> Callable[P, R]:
    """Run Django's per-request connection housekeeping around `func`.

    Django normally does this on request start/finish; FastAPI bypasses that
    cycle. FastAPI runs each sync endpoint *and each sync dependency* in its
    own thread-pool call, so the cleanup must run inside the call that does
    the queries. Convention: do DB work in endpoints (wrapped via
    DjangoDBRoute), not in dependencies — that keeps it to one connection
    check per request. `functools.wraps` keeps the signature FastAPI inspects.
    """

    @functools.wraps(func)
    def wrapper(*args: P.args, **kwargs: P.kwargs) -> R:
        close_old_connections()
        try:
            return func(*args, **kwargs)
        finally:
            close_old_connections()

    return wrapper


class DjangoDBRoute(APIRoute):
    """Route class that wraps every (sync) endpoint with `with_django_db`."""

    def __init__(self, path: str, endpoint: Callable, **kwargs):
        super().__init__(path, with_django_db(endpoint), **kwargs)


class NotFound(Exception):
    """404 with a machine-readable `code`, rendered by the handler in api/main.py."""

    status_code = 404

    def __init__(self, code: str, detail: str):
        self.code = code
        super().__init__(detail)


def get_cart(cart_id: UUID) -> Cart:
    """Call from an endpoint (not as a dependency, see with_django_db)."""
    try:
        return Cart.objects.get(pk=cart_id)
    except Cart.DoesNotExist:
        raise CartNotFound() from None
