from datetime import datetime
from decimal import Decimal
from typing import Annotated, Any, Generic, TypeVar
from uuid import UUID

from django.conf import settings
from pydantic import BaseModel, BeforeValidator, ConfigDict, EmailStr, Field

from catalog.models import Snowboard
from orders.models import CartItem, Order
from orders.services import MAX_QUANTITY_PER_ITEM


def _related_to_list(value: Any) -> Any:
    # Django related managers are not iterable; materialize them.
    return list(value.all()) if hasattr(value, "all") else value


ItemsT = TypeVar("ItemsT")
RelatedList = Annotated[list[ItemsT], BeforeValidator(_related_to_list)]


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# --- Catalog ----------------------------------------------------------------


class BrandOut(ORMModel):
    id: int
    name: str
    slug: str
    country: str
    description: str


class CategoryOut(ORMModel):
    id: int
    name: str
    slug: str
    description: str


class ImageOut(ORMModel):
    url: str
    alt_text: str


class VariantOut(ORMModel):
    id: int
    sku: str
    length_cm: int
    is_wide: bool
    waist_width_mm: int | None
    stock: int
    in_stock: bool


class SnowboardListItem(ORMModel):
    id: int
    slug: str
    name: str
    brand: BrandOut
    category: CategoryOut
    season: str
    profile: Snowboard.Profile
    shape: Snowboard.Shape
    flex: int
    skill_level: Snowboard.SkillLevel
    gender: Snowboard.Gender
    price: Decimal
    currency: str = Field(default_factory=lambda: settings.SHOP_CURRENCY)
    in_stock: bool
    primary_image: ImageOut | None


class SnowboardDetail(SnowboardListItem):
    description: str
    variants: RelatedList[VariantOut]
    images: RelatedList[ImageOut]


PageItemT = TypeVar("PageItemT")


class Page(BaseModel, Generic[PageItemT]):
    items: list[PageItemT]
    total: int
    page: int
    page_size: int
    pages: int


class SizeFinderOut(BaseModel):
    ideal_length_cm: int
    min_length_cm: int
    max_length_cm: int
    wide_recommended: bool
    boards: list[SnowboardListItem]


# --- Cart -------------------------------------------------------------------


class CartItemIn(BaseModel):
    variant_id: int
    quantity: int = Field(default=1, ge=1, le=MAX_QUANTITY_PER_ITEM)


class CartItemUpdate(BaseModel):
    quantity: int = Field(ge=1, le=MAX_QUANTITY_PER_ITEM)


class CartItemOut(BaseModel):
    id: int
    variant_id: int
    sku: str
    snowboard_slug: str
    snowboard_name: str
    brand_name: str
    length_cm: int
    is_wide: bool
    image_url: str | None
    unit_price: Decimal
    quantity: int
    line_total: Decimal
    available_quantity: int = Field(description="Units currently purchasable (0 if sold out or delisted)")

    @classmethod
    def from_item(cls, item: CartItem) -> "CartItemOut":
        board = item.variant.snowboard
        image = board.primary_image
        return cls(
            id=item.id,
            variant_id=item.variant_id,
            sku=item.variant.sku,
            snowboard_slug=board.slug,
            snowboard_name=board.name,
            brand_name=board.brand.name,
            length_cm=item.variant.length_cm,
            is_wide=item.variant.is_wide,
            image_url=image.url if image else None,
            unit_price=item.unit_price,
            quantity=item.quantity,
            line_total=item.line_total,
            available_quantity=item.variant.stock if board.is_active else 0,
        )


class CartOut(BaseModel):
    id: UUID
    items: list[CartItemOut]
    item_count: int
    currency: str
    subtotal: Decimal
    shipping: Decimal
    total: Decimal
    free_shipping_threshold: Decimal
    free_shipping_remaining: Decimal = Field(description="Amount missing for free shipping (0 if reached)")
    max_quantity_per_item: int


class ShopInfoOut(BaseModel):
    """Shop-wide settings a storefront needs for display."""

    currency: str
    shipping_flat: Decimal
    free_shipping_threshold: Decimal
    max_quantity_per_item: int


# --- Checkout / Orders ------------------------------------------------------


class Address(BaseModel):
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)
    street: str = Field(min_length=1, max_length=200)
    postal_code: str = Field(min_length=1, max_length=20)
    city: str = Field(min_length=1, max_length=100)
    country: str = Field(pattern=r"^[A-Z]{2}$", description="ISO 3166-1 alpha-2, e.g. DE")
    phone: str = Field(default="", max_length=40)


class AddressOut(ORMModel):
    """Stored address as-is. Deliberately without the input constraints of
    `Address`: data edited in the admin must not break order lookups."""

    first_name: str
    last_name: str
    street: str
    postal_code: str
    city: str
    country: str
    phone: str


class CheckoutIn(BaseModel):
    cart_id: UUID
    email: EmailStr
    shipping_address: Address


class OrderItemOut(ORMModel):
    product_name: str
    sku: str
    length_cm: int
    is_wide: bool
    unit_price: Decimal
    quantity: int
    line_total: Decimal


class OrderOut(BaseModel):
    number: str
    status: Order.Status
    email: str
    shipping_address: AddressOut
    items: list[OrderItemOut]
    currency: str
    subtotal: Decimal
    shipping: Decimal
    total: Decimal
    created_at: datetime

    @classmethod
    def from_order(cls, order: Order, **extra) -> "OrderOut":
        return cls(
            **extra,
            number=order.number,
            status=order.status,
            email=order.email,
            shipping_address=AddressOut.model_validate(order),
            items=[OrderItemOut.model_validate(item) for item in order.items.all()],
            currency=order.currency,
            subtotal=order.subtotal,
            shipping=order.shipping,
            total=order.total,
            created_at=order.created_at,
        )


class OrderCreatedOut(OrderOut):
    access_token: str = Field(
        description="Secret for GET /orders/{number} (header X-Order-Token). Returned only here."
    )
