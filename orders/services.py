"""Cart and checkout business logic, independent of the HTTP layer."""

from dataclasses import dataclass
from decimal import Decimal

from django.conf import settings
from django.db import IntegrityError, transaction
from django.db.models import F

from catalog.models import SnowboardVariant

from .models import Cart, CartItem, Order, OrderItem, generate_order_number


# Per cart line; keeps orders plausible for a consumer shop.
MAX_QUANTITY_PER_ITEM = 20


class CheckoutError(Exception):
    """Business rule violation. The API maps it to `status_code` and a JSON
    body with `detail`, a machine-readable `code` and `extra()` fields."""

    status_code = 400
    code = "checkout_error"

    def extra(self) -> dict:
        return {}


class CartNotFound(CheckoutError):
    status_code = 404
    code = "cart_not_found"

    def __init__(self):
        super().__init__("Cart not found.")


class CartItemNotFound(CheckoutError):
    status_code = 404
    code = "cart_item_not_found"

    def __init__(self):
        super().__init__("Cart item not found.")


class EmptyCart(CheckoutError):
    code = "empty_cart"

    def __init__(self):
        super().__init__("The cart is empty.")


class QuantityLimitExceeded(CheckoutError):
    status_code = 409
    code = "quantity_limit"

    def __init__(self, requested: int):
        self.requested = requested
        super().__init__(f"At most {MAX_QUANTITY_PER_ITEM} units per item, {requested} requested.")

    def extra(self) -> dict:
        return {"max": MAX_QUANTITY_PER_ITEM}


class InsufficientStock(CheckoutError):
    status_code = 409
    code = "insufficient_stock"

    def __init__(self, variant: SnowboardVariant, requested: int):
        self.variant = variant
        self.requested = requested
        super().__init__(
            f"Only {variant.stock} of {variant.sku} available, {requested} requested."
            if variant.snowboard.is_active
            else f"{variant.sku} is no longer available."
        )

    def extra(self) -> dict:
        available = self.variant.stock if self.variant.snowboard.is_active else 0
        return {"sku": self.variant.sku, "available": available}


class InvalidStatusTransition(Exception):
    def __init__(self, order: Order, status: str):
        self.order = order
        self.status = status
        super().__init__(f"{order.number}: {order.get_status_display()} → {Order.Status(status).label} is not allowed.")


@dataclass(frozen=True)
class Totals:
    subtotal: Decimal
    shipping: Decimal
    total: Decimal


def calculate_totals(subtotal: Decimal) -> Totals:
    if subtotal == 0 or subtotal >= settings.SHOP_FREE_SHIPPING_THRESHOLD:
        shipping = Decimal("0.00")
    else:
        shipping = settings.SHOP_SHIPPING_FLAT
    return Totals(subtotal=subtotal, shipping=shipping, total=subtotal + shipping)


def get_cart_items(cart: Cart) -> list[CartItem]:
    return list(
        cart.items.select_related("variant__snowboard__brand").prefetch_related("variant__snowboard__images")
    )


def cart_totals(items: list[CartItem]) -> Totals:
    return calculate_totals(sum((item.line_total for item in items), Decimal("0.00")))


def ensure_available(variant: SnowboardVariant, quantity: int) -> None:
    if quantity > MAX_QUANTITY_PER_ITEM:
        raise QuantityLimitExceeded(quantity)
    if not variant.snowboard.is_active or variant.stock < quantity:
        raise InsufficientStock(variant, quantity)


def lock_cart(cart_id) -> Cart:
    """Row-lock the cart for the current transaction.

    Every write to a cart and its items takes this lock *first*. A single
    lock order (cart, then items/variants) keeps concurrent cart edits and
    checkout from deadlocking, and lets writes that lose the race against a
    checkout fail cleanly with CartNotFound.
    """
    cart = Cart.objects.select_for_update().filter(pk=cart_id).first()
    if cart is None:
        raise CartNotFound()
    return cart


@transaction.atomic
def add_to_cart(cart: Cart, variant: SnowboardVariant, quantity: int) -> CartItem:
    cart = lock_cart(cart.pk)
    item, _ = CartItem.objects.select_for_update().get_or_create(
        cart=cart, variant=variant, defaults={"quantity": 0}
    )
    item.quantity += quantity
    ensure_available(variant, item.quantity)
    item.save(update_fields=["quantity"])
    cart.save(update_fields=["updated_at"])
    return item


def _locked_item(cart: Cart, item_id: int) -> CartItem:
    item = (
        CartItem.objects.select_for_update(of=("self",))
        .select_related("variant__snowboard")
        .filter(cart=cart, pk=item_id)
        .first()
    )
    if item is None:
        raise CartItemNotFound()
    return item


@transaction.atomic
def set_item_quantity(cart: Cart, item_id: int, quantity: int) -> CartItem:
    cart = lock_cart(cart.pk)
    item = _locked_item(cart, item_id)
    ensure_available(item.variant, quantity)
    item.quantity = quantity
    item.save(update_fields=["quantity"])
    cart.save(update_fields=["updated_at"])
    return item


@transaction.atomic
def remove_item(cart: Cart, item_id: int) -> None:
    cart = lock_cart(cart.pk)
    _locked_item(cart, item_id).delete()
    cart.save(update_fields=["updated_at"])


@transaction.atomic
def delete_cart(cart: Cart) -> None:
    # The cascade deletes items before the cart row; lock the cart first anyway.
    lock_cart(cart.pk).delete()


@transaction.atomic
def place_order(cart: Cart, *, email: str, address: dict) -> Order:
    """Turn a cart into an order: re-check stock under lock, snapshot line
    items, decrement inventory and delete the cart — all or nothing."""
    # Concurrent checkouts of the same cart (double submit, retry) serialize
    # here; the loser finds the cart already deleted.
    cart = lock_cart(cart.pk)
    items = get_cart_items(cart)
    if not items:
        raise EmptyCart()

    locked = (
        SnowboardVariant.objects.select_for_update(of=("self",))
        .select_related("snowboard")
        .in_bulk([item.variant_id for item in items])
    )
    for item in items:
        ensure_available(locked[item.variant_id], item.quantity)

    totals = cart_totals(items)
    order = _create_order(
        email=email,
        subtotal=totals.subtotal,
        shipping=totals.shipping,
        total=totals.total,
        **address,
    )
    OrderItem.objects.bulk_create(
        OrderItem(
            order=order,
            variant=item.variant,
            product_name=f"{item.variant.snowboard.brand.name} {item.variant.snowboard.name}",
            sku=item.variant.sku,
            length_cm=item.variant.length_cm,
            is_wide=item.variant.is_wide,
            unit_price=item.unit_price,
            quantity=item.quantity,
        )
        for item in items
    )
    for item in items:
        SnowboardVariant.objects.filter(pk=item.variant_id).update(stock=F("stock") - item.quantity)

    cart.delete()
    return order


ORDER_NUMBER_ATTEMPTS = 5


def _create_order(**fields) -> Order:
    """Create the order, drawing a new random number if one collides."""
    for attempt in range(ORDER_NUMBER_ATTEMPTS):
        try:
            # Savepoint: a unique violation must not abort the checkout transaction.
            with transaction.atomic():
                return Order.objects.create(number=generate_order_number(), **fields)
        except IntegrityError:
            if attempt == ORDER_NUMBER_ATTEMPTS - 1:
                raise
    raise AssertionError("unreachable")


@transaction.atomic
def change_order_status(order: Order, status: str) -> Order:
    """Move an order along Order.ALLOWED_TRANSITIONS. Cancelling puts the
    ordered units back into stock (lines whose variant was deleted are skipped)."""
    order = Order.objects.select_for_update().get(pk=order.pk)
    if not order.can_transition_to(status):
        raise InvalidStatusTransition(order, status)
    if status == Order.Status.CANCELLED:
        for item in order.items.exclude(variant=None):
            SnowboardVariant.objects.filter(pk=item.variant_id).update(stock=F("stock") + item.quantity)
    order.status = status
    order.save(update_fields=["status", "updated_at"])
    return order
