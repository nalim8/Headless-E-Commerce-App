import secrets
from typing import Annotated

from fastapi import APIRouter, Header, status

from api.deps import DjangoDBRoute, NotFound, get_cart
from api.schemas import CheckoutIn, OrderCreatedOut, OrderOut
from orders.models import Order
from orders.services import place_order

router = APIRouter(tags=["checkout"], route_class=DjangoDBRoute)


@router.post("/checkout", response_model=OrderCreatedOut, status_code=status.HTTP_201_CREATED)
def checkout(payload: CheckoutIn):
    """Place an order from a cart. Payment is not integrated yet: orders start
    in ``pending_payment`` and are marked paid via the admin (or a PSP webhook).

    The response contains the order's `access_token`; keep it to show the
    order later. It is not returned anywhere else."""
    cart = get_cart(payload.cart_id)
    order = place_order(cart, email=payload.email, address=payload.shipping_address.model_dump())
    return OrderCreatedOut.from_order(order, access_token=order.access_token)


@router.get("/orders/{number}", response_model=OrderOut)
def get_order(number: str, x_order_token: Annotated[str, Header(description="access_token from checkout")]):
    """Guest order lookup. The token travels in a header so it stays out of
    URLs and access logs; a wrong token looks exactly like an unknown order."""
    order = Order.objects.filter(number=number).prefetch_related("items").first()
    if order is None or not secrets.compare_digest(order.access_token, x_order_token):
        raise NotFound("order_not_found", "Order not found.")
    return OrderOut.from_order(order)
