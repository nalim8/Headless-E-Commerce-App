import secrets
import uuid

from django.conf import settings
from django.db import models

from catalog.models import SnowboardVariant


class Cart(models.Model):
    """Anonymous cart, identified by an unguessable UUID held by the client."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return str(self.id)


class CartItem(models.Model):
    cart = models.ForeignKey(Cart, on_delete=models.CASCADE, related_name="items")
    variant = models.ForeignKey(SnowboardVariant, on_delete=models.CASCADE, related_name="+")
    quantity = models.PositiveIntegerField(default=1)
    added_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["added_at", "id"]
        constraints = [
            models.UniqueConstraint(fields=["cart", "variant"], name="unique_cart_variant"),
        ]

    @property
    def unit_price(self):
        return self.variant.snowboard.price

    @property
    def line_total(self):
        return self.unit_price * self.quantity


def generate_order_number() -> str:
    return f"SB-{secrets.token_hex(4).upper()}"


def generate_access_token() -> str:
    return secrets.token_urlsafe(32)


class Order(models.Model):
    class Status(models.TextChoices):
        PENDING_PAYMENT = "pending_payment", "Pending payment"
        PAID = "paid", "Paid"
        SHIPPED = "shipped", "Shipped"
        CANCELLED = "cancelled", "Cancelled"

    # Shipped and cancelled orders are final. Enforced by orders.services.change_order_status.
    ALLOWED_TRANSITIONS = {
        Status.PENDING_PAYMENT: {Status.PAID, Status.CANCELLED},
        Status.PAID: {Status.SHIPPED, Status.CANCELLED},
    }

    number = models.CharField(max_length=20, unique=True, default=generate_order_number, editable=False)
    # Grants access to the guest order page; kept out of URLs (see frontend order page).
    access_token = models.CharField(max_length=64, unique=True, default=generate_access_token, editable=False)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING_PAYMENT)

    email = models.EmailField()
    first_name = models.CharField(max_length=100)
    last_name = models.CharField(max_length=100)
    street = models.CharField(max_length=200)
    postal_code = models.CharField(max_length=20)
    city = models.CharField(max_length=100)
    country = models.CharField(max_length=2, help_text="ISO 3166-1 alpha-2")
    phone = models.CharField(max_length=40, blank=True)

    currency = models.CharField(max_length=3, default=settings.SHOP_CURRENCY)
    subtotal = models.DecimalField(max_digits=10, decimal_places=2)
    shipping = models.DecimalField(max_digits=10, decimal_places=2)
    total = models.DecimalField(max_digits=10, decimal_places=2)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.number

    def can_transition_to(self, status: str) -> bool:
        return status in self.ALLOWED_TRANSITIONS.get(self.status, set())


class OrderItem(models.Model):
    """Line item with a snapshot of the product data at purchase time."""

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    variant = models.ForeignKey(
        SnowboardVariant, on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    product_name = models.CharField(max_length=300)
    sku = models.CharField(max_length=40)
    length_cm = models.PositiveSmallIntegerField()
    is_wide = models.BooleanField()
    unit_price = models.DecimalField(max_digits=8, decimal_places=2)
    quantity = models.PositiveIntegerField()

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return f"{self.quantity}× {self.sku}"

    @property
    def line_total(self):
        return self.unit_price * self.quantity
