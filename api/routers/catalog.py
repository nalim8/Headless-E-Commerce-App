import math
from decimal import Decimal
from typing import Literal

from django.conf import settings
from django.db import connection
from django.db.models import Q
from fastapi import APIRouter, Query

from api.deps import DjangoDBRoute, NotFound
from api.schemas import (
    BrandOut,
    CategoryOut,
    Page,
    ShopInfoOut,
    SizeFinderOut,
    SnowboardDetail,
    SnowboardListItem,
)
from catalog.models import Brand, Category, Snowboard
from catalog.sizing import RidingStyle, recommend_size
from orders.services import MAX_QUANTITY_PER_ITEM

router = APIRouter(tags=["catalog"], route_class=DjangoDBRoute)

SORT_FIELDS = {
    "newest": "-created_at",
    "price_asc": "price",
    "price_desc": "-price",
    "name": "name",
}


def storefront_boards():
    return (
        Snowboard.objects.filter(is_active=True)
        .select_related("brand", "category")
        .prefetch_related("variants", "images")
    )


@router.get("/health", include_in_schema=False)
def health():
    """For the hosting platform's health check: answers only if the DB does."""
    with connection.cursor() as cursor:
        cursor.execute("SELECT 1")
    return {"status": "ok"}


@router.get("/shop", response_model=ShopInfoOut)
def shop_info():
    return ShopInfoOut(
        currency=settings.SHOP_CURRENCY,
        shipping_flat=settings.SHOP_SHIPPING_FLAT,
        free_shipping_threshold=settings.SHOP_FREE_SHIPPING_THRESHOLD,
        max_quantity_per_item=MAX_QUANTITY_PER_ITEM,
    )


@router.get("/brands", response_model=list[BrandOut])
def list_brands():
    return list(Brand.objects.all())


@router.get("/categories", response_model=list[CategoryOut])
def list_categories():
    return list(Category.objects.all())


@router.get("/products", response_model=Page[SnowboardListItem])
def list_products(
    q: str | None = Query(None, description="Full-text search in name, brand and description"),
    brand: list[str] = Query([], description="Brand slug(s)"),
    category: list[str] = Query([], description="Category slug(s)"),
    profile: list[Snowboard.Profile] = Query([]),
    shape: list[Snowboard.Shape] = Query([]),
    skill_level: list[Snowboard.SkillLevel] = Query([]),
    gender: Snowboard.Gender | None = None,
    min_flex: int | None = Query(None, ge=1, le=10),
    max_flex: int | None = Query(None, ge=1, le=10),
    min_price: Decimal | None = Query(None, ge=0),
    max_price: Decimal | None = Query(None, ge=0),
    min_length_cm: int | None = Query(None, description="At least one size this long"),
    max_length_cm: int | None = Query(None, description="At least one size this short"),
    wide: bool | None = Query(None, description="Only boards available in (non-)wide"),
    in_stock: bool = Query(False, description="Only sizes that are in stock"),
    sort: Literal["newest", "price_asc", "price_desc", "name"] = "newest",
    page: int = Query(1, ge=1),
    page_size: int = Query(24, ge=1, le=100),
):
    boards = storefront_boards()

    if q:
        boards = boards.filter(
            Q(name__icontains=q) | Q(brand__name__icontains=q) | Q(description__icontains=q)
        )
    if brand:
        boards = boards.filter(brand__slug__in=brand)
    if category:
        boards = boards.filter(category__slug__in=category)
    if profile:
        boards = boards.filter(profile__in=profile)
    if shape:
        boards = boards.filter(shape__in=shape)
    if skill_level:
        boards = boards.filter(skill_level__in=skill_level)
    if gender:
        boards = boards.filter(gender=gender)
    if min_flex is not None:
        boards = boards.filter(flex__gte=min_flex)
    if max_flex is not None:
        boards = boards.filter(flex__lte=max_flex)
    if min_price is not None:
        boards = boards.filter(price__gte=min_price)
    if max_price is not None:
        boards = boards.filter(price__lte=max_price)

    # All size conditions must hold for the *same* variant, so they go into
    # a single filter() call (one join).
    variant_q = Q()
    if min_length_cm is not None:
        variant_q &= Q(variants__length_cm__gte=min_length_cm)
    if max_length_cm is not None:
        variant_q &= Q(variants__length_cm__lte=max_length_cm)
    if wide is not None:
        variant_q &= Q(variants__is_wide=wide)
    if in_stock:
        variant_q &= Q(variants__stock__gt=0)
    if variant_q:
        boards = boards.filter(variant_q).distinct()

    boards = boards.order_by(SORT_FIELDS[sort], "id")
    total = boards.count()
    offset = (page - 1) * page_size
    return Page[SnowboardListItem](
        items=[SnowboardListItem.model_validate(board) for board in boards[offset : offset + page_size]],
        total=total,
        page=page,
        page_size=page_size,
        pages=math.ceil(total / page_size),
    )


@router.get("/products/{slug}", response_model=SnowboardDetail)
def get_product(slug: str):
    board = storefront_boards().filter(slug=slug).first()
    if board is None:
        raise NotFound("product_not_found", "Product not found.")
    return SnowboardDetail.model_validate(board)


@router.get("/size-finder", response_model=SizeFinderOut)
def size_finder(
    height_cm: int = Query(ge=100, le=230),
    weight_kg: int = Query(ge=20, le=200),
    riding_style: RidingStyle = "all_mountain",
    skill_level: Snowboard.SkillLevel = Snowboard.SkillLevel.INTERMEDIATE,
    boot_size_eu: float | None = Query(None, ge=30, le=52),
    limit: int = Query(12, ge=1, le=50),
):
    """Recommend a board length range and list matching boards in stock."""
    rec = recommend_size(height_cm, weight_kg, riding_style, skill_level.value, boot_size_eu)
    boards = (
        storefront_boards()
        .filter(
            variants__length_cm__gte=rec.min_length_cm,
            variants__length_cm__lte=rec.max_length_cm,
            variants__is_wide=rec.wide_recommended,
            variants__stock__gt=0,
        )
        .distinct()
        .order_by("price", "id")[:limit]
    )
    return SizeFinderOut(
        ideal_length_cm=rec.ideal_length_cm,
        min_length_cm=rec.min_length_cm,
        max_length_cm=rec.max_length_cm,
        wide_recommended=rec.wide_recommended,
        boards=[SnowboardListItem.model_validate(board) for board in boards],
    )
