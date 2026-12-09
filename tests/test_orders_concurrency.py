import threading
import time

import pytest
from django.db import connection, transaction

from catalog.models import SnowboardVariant
from orders.models import Cart, CartItem, Order
from orders.services import (
    CartNotFound,
    InvalidStatusTransition,
    add_to_cart,
    change_order_status,
    delete_cart,
    remove_item,
    set_item_quantity,
)

pytestmark = pytest.mark.django_db(transaction=True)

ADDRESS = {
    "first_name": "Lena",
    "last_name": "Berg",
    "street": "Talstraße 1",
    "postal_code": "87561",
    "city": "Oberstdorf",
    "country": "DE",
}


@pytest.fixture
def board(make_board):
    return make_board("Gipfelstürmer", price="120.00", stock=5, lengths=(154, 157))


def checkout(client, cart_id) -> dict:
    response = client.post(
        "/api/v1/checkout",
        json={"cart_id": str(cart_id), "email": "lena@example.com", "shipping_address": ADDRESS},
    )
    assert response.status_code == 201, response.json()
    return response.json()


def ordered_cart(client, variant, quantity=1) -> dict:
    cart_id = client.post("/api/v1/carts").json()["id"]
    client.post(f"/api/v1/carts/{cart_id}/items", json={"variant_id": variant.id, "quantity": quantity})
    return checkout(client, cart_id)


# --- Lock order: cart writes vs. checkout ----------------------------------

CART_WRITES = {
    "set_quantity": lambda cart, item, other: set_item_quantity(cart, item.pk, 2),
    "add_item": lambda cart, item, other: add_to_cart(cart, other, 1),
    "remove_item": lambda cart, item, other: remove_item(cart, item.pk),
    "delete_cart": lambda cart, item, other: delete_cart(cart),
}


@pytest.mark.parametrize("operation", CART_WRITES)
def test_cart_write_racing_a_checkout_fails_cleanly(board, operation):
    """A checkout holds the cart lock and then deletes the cart (which also
    deletes its items). A concurrent cart write must queue behind the cart
    lock instead of grabbing an item lock first; otherwise the two deadlock
    or the write fails with an IntegrityError (both are 500s)."""
    first, other = board.variants.all()
    cart = Cart.objects.create()
    item = CartItem.objects.create(cart=cart, variant=first, quantity=1)
    stale_cart = Cart.objects.get(pk=cart.pk)
    checkout_has_lock = threading.Event()
    writer_started = threading.Event()
    outcomes = {}

    def checkout_like():
        try:
            with transaction.atomic():
                Cart.objects.select_for_update().get(pk=cart.pk)  # what place_order does first
                checkout_has_lock.set()
                writer_started.wait(5)
                time.sleep(0.5)  # let the writer run into its first lock
                Cart.objects.filter(pk=cart.pk).delete()
            outcomes["checkout"] = "committed"
        except Exception as exc:  # noqa: BLE001 - record any failure for the assert
            outcomes["checkout"] = type(exc).__name__
        finally:
            connection.close()

    def writer():
        checkout_has_lock.wait(5)
        writer_started.set()
        try:
            CART_WRITES[operation](stale_cart, item, other)
            outcomes["writer"] = "ok"
        except CartNotFound:
            outcomes["writer"] = "cart_not_found"
        except Exception as exc:  # noqa: BLE001
            outcomes["writer"] = type(exc).__name__
        finally:
            connection.close()

    threads = [threading.Thread(target=checkout_like), threading.Thread(target=writer)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(15)

    assert outcomes == {"checkout": "committed", "writer": "cart_not_found"}


# --- Order numbers ------------------------------------------------------------


def test_order_number_collision_draws_a_new_number(client, board, monkeypatch):
    variant = board.variants.first()
    existing = ordered_cart(client, variant)["number"]
    numbers = iter([existing, "SB-FRESH001"])
    monkeypatch.setattr("orders.services.generate_order_number", lambda: next(numbers))

    second = ordered_cart(client, variant)

    assert second["number"] == "SB-FRESH001"
    assert Order.objects.count() == 2


# --- Status transitions --------------------------------------------------------


def test_status_flow_and_final_states(client, board):
    variant = board.variants.first()
    order = Order.objects.get(number=ordered_cart(client, variant)["number"])

    change_order_status(order, Order.Status.PAID)
    change_order_status(order, Order.Status.SHIPPED)

    for status in (Order.Status.CANCELLED, Order.Status.PAID):
        with pytest.raises(InvalidStatusTransition):
            change_order_status(order, status)
    assert Order.objects.get(pk=order.pk).status == Order.Status.SHIPPED


def test_cannot_ship_unpaid_order(client, board):
    order = Order.objects.get(number=ordered_cart(client, board.variants.first())["number"])

    with pytest.raises(InvalidStatusTransition):
        change_order_status(order, Order.Status.SHIPPED)


def test_cancelling_restocks_once(client, board):
    variant = board.variants.first()
    order = Order.objects.get(number=ordered_cart(client, variant, quantity=2)["number"])
    assert SnowboardVariant.objects.get(pk=variant.pk).stock == 3

    change_order_status(order, Order.Status.CANCELLED)

    assert SnowboardVariant.objects.get(pk=variant.pk).stock == 5
    with pytest.raises(InvalidStatusTransition):
        change_order_status(order, Order.Status.CANCELLED)
    assert SnowboardVariant.objects.get(pk=variant.pk).stock == 5


def test_cancelling_skips_lines_of_deleted_variants(client, board):
    variant = board.variants.first()
    order = Order.objects.get(number=ordered_cart(client, variant)["number"])
    variant.delete()

    change_order_status(order, Order.Status.CANCELLED)

    assert Order.objects.get(pk=order.pk).status == Order.Status.CANCELLED


def test_admin_actions_enforce_transitions(admin_client, client, board):
    order = Order.objects.get(number=ordered_cart(client, board.variants.first())["number"])

    response = admin_client.post(
        "/admin/orders/order/",
        {"action": "mark_shipped", "_selected_action": [order.pk]},
        follow=True,
    )

    assert Order.objects.get(pk=order.pk).status == Order.Status.PENDING_PAYMENT
    assert "Skipped" in response.content.decode()
