from decimal import Decimal
from uuid import UUID

from django.conf import settings
from fastapi import APIRouter, Response, status

from api.deps import DjangoDBRoute, NotFound, get_cart
from api.schemas import CartItemIn, CartItemOut, CartItemUpdate, CartOut
from catalog.models import SnowboardVariant
from orders.models import Cart
from orders.services import (
    MAX_QUANTITY_PER_ITEM,
    add_to_cart,
    cart_totals,
    delete_cart,
    get_cart_items,
    remove_item,
    set_item_quantity,
)

router = APIRouter(prefix="/carts", tags=["cart"], route_class=DjangoDBRoute)


def cart_response(cart: Cart) -> CartOut:
    items = get_cart_items(cart)
    totals = cart_totals(items)
    return CartOut(
        id=cart.id,
        items=[CartItemOut.from_item(item) for item in items],
        item_count=sum(item.quantity for item in items),
        currency=settings.SHOP_CURRENCY,
        subtotal=totals.subtotal,
        shipping=totals.shipping,
        total=totals.total,
        free_shipping_threshold=settings.SHOP_FREE_SHIPPING_THRESHOLD,
        free_shipping_remaining=max(settings.SHOP_FREE_SHIPPING_THRESHOLD - totals.subtotal, Decimal("0.00")),
        max_quantity_per_item=MAX_QUANTITY_PER_ITEM,
    )


@router.post("", response_model=CartOut, status_code=status.HTTP_201_CREATED)
def create_cart():
    return cart_response(Cart.objects.create())


# Carts are looked up inside the endpoints rather than via Depends(): FastAPI
# runs every sync dependency in its own thread-pool call, and DB access
# should happen in the endpoint's call only (one connection check per request,
# see api/deps.py).


@router.get("/{cart_id}", response_model=CartOut)
def read_cart(cart_id: UUID):
    return cart_response(get_cart(cart_id))


@router.post("/{cart_id}/items", response_model=CartOut)
def add_item(cart_id: UUID, payload: CartItemIn):
    cart = get_cart(cart_id)
    variant = SnowboardVariant.objects.select_related("snowboard").filter(pk=payload.variant_id).first()
    if variant is None or not variant.snowboard.is_active:
        raise NotFound("variant_not_found", "Variant not found.")
    add_to_cart(cart, variant, payload.quantity)
    return cart_response(cart)


@router.patch("/{cart_id}/items/{item_id}", response_model=CartOut)
def update_item(cart_id: UUID, item_id: int, payload: CartItemUpdate):
    cart = get_cart(cart_id)
    set_item_quantity(cart, item_id, payload.quantity)
    return cart_response(cart)


@router.delete("/{cart_id}/items/{item_id}", response_model=CartOut)
def delete_item(cart_id: UUID, item_id: int):
    cart = get_cart(cart_id)
    remove_item(cart, item_id)
    return cart_response(cart)


@router.delete("/{cart_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_cart(cart_id: UUID):
    delete_cart(get_cart(cart_id))
    return Response(status_code=status.HTTP_204_NO_CONTENT)
