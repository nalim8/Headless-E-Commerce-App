from decimal import Decimal

import pytest
from fastapi.testclient import TestClient

from catalog.models import Brand, Category, ProductImage, Snowboard, SnowboardVariant


@pytest.fixture
def client():
    from api.main import app

    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def brand():
    return Brand.objects.create(name="Nordkamm Boards", slug="nordkamm-boards", country="DE")


@pytest.fixture
def category():
    return Category.objects.create(name="All-Mountain", slug="all-mountain")


@pytest.fixture
def make_board(brand, category):
    def make(name="Gipfelstürmer", price="500.00", stock=5, lengths=(154, 158), **fields):
        board = Snowboard.objects.create(
            name=name,
            slug=name.lower().replace(" ", "-"),
            brand=fields.pop("brand", brand),
            category=fields.pop("category", category),
            season="2026/27",
            profile=fields.pop("profile", Snowboard.Profile.CAMBER),
            shape=fields.pop("shape", Snowboard.Shape.TWIN),
            flex=fields.pop("flex", 5),
            skill_level=fields.pop("skill_level", Snowboard.SkillLevel.INTERMEDIATE),
            price=Decimal(price),
            **fields,
        )
        for length in lengths:
            SnowboardVariant.objects.create(
                snowboard=board, sku=f"{board.slug}-{length}", length_cm=length, stock=stock
            )
        ProductImage.objects.create(snowboard=board, url="https://example.com/board.png", alt_text=name)
        return board

    return make
