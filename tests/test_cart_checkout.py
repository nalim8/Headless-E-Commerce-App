import threading

import pytest
from django.db import connection

from catalog.models import SnowboardVariant
from orders.models import Cart, CartItem, Order
from orders.services import CartNotFound, place_order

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
def variant(make_board):
    board = make_board("Gipfelstürmer", price="120.00", stock=3, lengths=(157,))
    return board.variants.get()


def new_cart(client) -> str:
    response = client.post("/api/v1/carts")
    assert response.status_code == 201
    return response.json()["id"]


def test_cart_lifecycle(client, variant):
    cart_id = new_cart(client)

    cart = client.post(f"/api/v1/carts/{cart_id}/items", json={"variant_id": variant.id}).json()
    cart = client.post(f"/api/v1/carts/{cart_id}/items", json={"variant_id": variant.id}).json()
    assert len(cart["items"]) == 1
    item = cart["items"][0]
    assert (item["quantity"], item["line_total"], item["sku"]) == (2, "240.00", variant.sku)
    assert item["available_quantity"] == 3
    # Below the free-shipping threshold
    assert (cart["subtotal"], cart["shipping"], cart["total"]) == ("240.00", "9.90", "249.90")

    cart = client.patch(f"/api/v1/carts/{cart_id}/items/{item['id']}", json={"quantity": 3}).json()
    assert (cart["item_count"], cart["shipping"], cart["total"]) == (3, "0.00", "360.00")

    cart = client.delete(f"/api/v1/carts/{cart_id}/items/{item['id']}").json()
    assert cart["items"] == []
    assert cart["total"] == "0.00"


def test_cannot_add_more_than_stock(client, variant):
    cart_id = new_cart(client)

    response = client.post(f"/api/v1/carts/{cart_id}/items", json={"variant_id": variant.id, "quantity": 4})

    assert response.status_code == 409
    assert response.json() | {"detail": None} == {
        "detail": None,
        "code": "insufficient_stock",
        "sku": variant.sku,
        "available": 3,
    }
    assert client.get(f"/api/v1/carts/{cart_id}").json()["items"] == []


def test_unknown_cart_and_variant(client, variant):
    assert client.get("/api/v1/carts/00000000-0000-0000-0000-000000000000").status_code == 404
    cart_id = new_cart(client)
    assert client.post(f"/api/v1/carts/{cart_id}/items", json={"variant_id": 999}).status_code == 404


def test_checkout_creates_order_and_decrements_stock(client, variant):
    cart_id = new_cart(client)
    client.post(f"/api/v1/carts/{cart_id}/items", json={"variant_id": variant.id, "quantity": 2})

    response = client.post(
        "/api/v1/checkout",
        json={"cart_id": cart_id, "email": "lena@example.com", "shipping_address": ADDRESS},
    )

    assert response.status_code == 201
    order = response.json()
    assert order["status"] == "pending_payment"
    assert order["total"] == "249.90"
    assert order["items"][0]["product_name"] == "Nordkamm Boards Gipfelstürmer"
    assert order["shipping_address"]["city"] == "Oberstdorf"
    assert SnowboardVariant.objects.get(pk=variant.pk).stock == 1
    assert not Cart.objects.filter(pk=cart_id).exists()

    url = f"/api/v1/orders/{order['number']}"
    lookup = client.get(url, headers={"X-Order-Token": order["access_token"]})
    assert lookup.status_code == 200
    assert lookup.json()["number"] == order["number"]
    assert "access_token" not in lookup.json()
    wrong_token = client.get(url, headers={"X-Order-Token": "guess"})
    assert (wrong_token.status_code, wrong_token.json()["code"]) == (404, "order_not_found")
    # The email alone no longer opens an order
    assert client.get(url, params={"email": "lena@example.com"}).status_code == 422


def test_checkout_fails_when_stock_sold_out_meanwhile(client, variant):
    cart_id = new_cart(client)
    client.post(f"/api/v1/carts/{cart_id}/items", json={"variant_id": variant.id, "quantity": 2})
    SnowboardVariant.objects.filter(pk=variant.pk).update(stock=1)

    response = client.post(
        "/api/v1/checkout",
        json={"cart_id": cart_id, "email": "lena@example.com", "shipping_address": ADDRESS},
    )

    assert response.status_code == 409
    assert response.json()["available"] == 1
    assert client.get(f"/api/v1/carts/{cart_id}").json()["items"][0]["available_quantity"] == 1
    assert Order.objects.count() == 0
    assert SnowboardVariant.objects.get(pk=variant.pk).stock == 1
    assert Cart.objects.filter(pk=cart_id).exists()


def test_checkout_rejects_empty_cart_and_invalid_input(client):
    cart_id = new_cart(client)
    payload = {"cart_id": cart_id, "email": "lena@example.com", "shipping_address": ADDRESS}

    empty = client.post("/api/v1/checkout", json=payload)
    assert (empty.status_code, empty.json()["code"]) == (400, "empty_cart")
    assert client.post("/api/v1/checkout", json={**payload, "email": "nope"}).status_code == 422
    bad_country = {**payload, "shipping_address": {**ADDRESS, "country": "Germany"}}
    assert client.post("/api/v1/checkout", json=bad_country).status_code == 422


def test_admin_is_served_by_django(client):
    response = client.get("/admin/login/")
    assert response.status_code == 200
    assert "Snowboard Shop Backoffice" in response.text


def test_free_shipping_hint_and_shop_info(client, variant):
    cart_id = new_cart(client)
    cart = client.post(f"/api/v1/carts/{cart_id}/items", json={"variant_id": variant.id}).json()

    assert (cart["free_shipping_threshold"], cart["free_shipping_remaining"]) == ("300.00", "180.00")
    assert cart["max_quantity_per_item"] == 20
    assert client.get("/api/v1/shop").json() == {
        "currency": "EUR",
        "shipping_flat": "9.90",
        "free_shipping_threshold": "300.00",
        "max_quantity_per_item": 20,
    }


def test_quantity_limit_applies_to_accumulated_adds(client, make_board):
    variant = make_board("Big Stock", stock=50, lengths=(158,)).variants.get()
    cart_id = new_cart(client)
    cart = client.post(f"/api/v1/carts/{cart_id}/items", json={"variant_id": variant.id, "quantity": 20}).json()

    response = client.post(f"/api/v1/carts/{cart_id}/items", json={"variant_id": variant.id, "quantity": 1})

    assert response.status_code == 409
    assert (response.json()["code"], response.json()["max"]) == ("quantity_limit", 20)
    assert client.get(f"/api/v1/carts/{cart_id}").json()["items"][0]["quantity"] == 20
    # The line stays editable within the limit
    item_id = cart["items"][0]["id"]
    assert client.patch(f"/api/v1/carts/{cart_id}/items/{item_id}", json={"quantity": 19}).status_code == 200


def test_not_found_errors_carry_codes(client, variant):
    missing_cart = client.get("/api/v1/carts/00000000-0000-0000-0000-000000000000")
    assert (missing_cart.status_code, missing_cart.json()["code"]) == (404, "cart_not_found")

    cart_id = new_cart(client)
    missing_variant = client.post(f"/api/v1/carts/{cart_id}/items", json={"variant_id": 999})
    assert (missing_variant.status_code, missing_variant.json()["code"]) == (404, "variant_not_found")


def test_second_checkout_of_same_cart_is_rejected(client, variant):
    cart_id = new_cart(client)
    client.post(f"/api/v1/carts/{cart_id}/items", json={"variant_id": variant.id})
    payload = {"cart_id": cart_id, "email": "lena@example.com", "shipping_address": ADDRESS}

    assert client.post("/api/v1/checkout", json=payload).status_code == 201
    retry = client.post("/api/v1/checkout", json=payload)

    assert (retry.status_code, retry.json()["code"]) == (404, "cart_not_found")
    assert Order.objects.count() == 1


def test_concurrent_checkouts_of_same_cart_create_one_order(variant):
    """Double submit: both requests pass the API's cart lookup, then race in
    place_order. The cart row lock must let exactly one of them win."""
    cart = Cart.objects.create()
    CartItem.objects.create(cart=cart, variant=variant, quantity=1)
    barrier = threading.Barrier(2)
    outcomes = []

    def checkout():
        try:
            stale_cart = Cart.objects.get(pk=cart.pk)
            barrier.wait()
            place_order(stale_cart, email="lena@example.com", address={**ADDRESS, "phone": ""})
            outcomes.append("order")
        except CartNotFound:
            outcomes.append("cart_not_found")
        finally:
            connection.close()

    threads = [threading.Thread(target=checkout) for _ in range(2)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()

    assert sorted(outcomes) == ["cart_not_found", "order"]
    assert Order.objects.count() == 1
    assert SnowboardVariant.objects.get(pk=variant.pk).stock == 2


def test_order_lookup_tolerates_admin_edited_address(client, variant):
    cart_id = new_cart(client)
    client.post(f"/api/v1/carts/{cart_id}/items", json={"variant_id": variant.id})
    order = client.post(
        "/api/v1/checkout",
        json={"cart_id": cart_id, "email": "lena@example.com", "shipping_address": ADDRESS},
    ).json()
    # The admin form accepts values the checkout input schema would reject.
    Order.objects.filter(number=order["number"]).update(country="de", street="")

    lookup = client.get(f"/api/v1/orders/{order['number']}", headers={"X-Order-Token": order["access_token"]})

    assert lookup.status_code == 200
    assert lookup.json()["shipping_address"]["country"] == "de"
