import pytest

from catalog.models import Brand, Snowboard
from catalog.sizing import recommend_size

# FastAPI runs sync endpoints in worker threads, which use their own DB
# connection and cannot see data from an uncommitted test transaction.
pytestmark = pytest.mark.django_db(transaction=True)


def test_list_products_returns_only_active_boards(client, make_board):
    make_board("Visible")
    make_board("Hidden", is_active=False)

    data = client.get("/api/v1/products").json()

    assert data["total"] == 1
    item = data["items"][0]
    assert item["name"] == "Visible"
    assert item["brand"]["slug"] == "nordkamm-boards"
    assert item["price"] == "500.00"
    assert item["currency"] == "EUR"
    assert item["in_stock"] is True
    assert item["primary_image"]["url"] == "https://example.com/board.png"


def test_filters_and_sorting(client, make_board):
    other_brand = Brand.objects.create(name="Driftline", slug="driftline")
    make_board("Stiff", price="700.00", flex=9, profile=Snowboard.Profile.CAMBER)
    make_board("Soft", price="350.00", flex=2, profile=Snowboard.Profile.ROCKER, brand=other_brand)
    make_board("Short", price="400.00", lengths=(130,), stock=0)

    def names(**params):
        return [item["name"] for item in client.get("/api/v1/products", params=params).json()["items"]]

    assert names(brand="driftline") == ["Soft"]
    assert names(min_flex=8) == ["Stiff"]
    assert names(profile=["rocker", "camber"], sort="price_asc") == ["Soft", "Short", "Stiff"]
    assert names(max_price="450", sort="price_desc") == ["Short", "Soft"]
    assert names(min_length_cm=150, sort="name") == ["Soft", "Stiff"]
    assert names(in_stock=True, sort="name") == ["Soft", "Stiff"]
    assert names(q="sti") == ["Stiff"]


def test_pagination(client, make_board):
    for i in range(5):
        make_board(f"Board {i}")

    data = client.get("/api/v1/products", params={"page": 2, "page_size": 2, "sort": "name"}).json()

    assert [item["name"] for item in data["items"]] == ["Board 2", "Board 3"]
    assert (data["total"], data["pages"]) == (5, 3)


def test_product_detail(client, make_board):
    make_board("Deep Field", lengths=(152, 156))

    data = client.get("/api/v1/products/deep-field").json()

    assert [v["length_cm"] for v in data["variants"]] == [152, 156]
    assert data["images"][0]["alt_text"] == "Deep Field"
    assert client.get("/api/v1/products/nope").status_code == 404


def test_brands_and_categories(client, brand, category):
    assert client.get("/api/v1/brands").json()[0]["name"] == brand.name
    assert client.get("/api/v1/categories").json()[0]["slug"] == category.slug


def test_size_finder(client, make_board):
    make_board("Fits", lengths=(157,))
    make_board("Too Long", lengths=(170,))

    data = client.get("/api/v1/size-finder", params={"height_cm": 180, "weight_kg": 75}).json()

    assert data["ideal_length_cm"] == 158
    assert data["wide_recommended"] is False
    assert [board["name"] for board in data["boards"]] == ["Fits"]


@pytest.mark.parametrize(
    ("kwargs", "ideal", "wide"),
    [
        ({"height_cm": 180, "weight_kg": 75}, 158, False),
        ({"height_cm": 180, "weight_kg": 110}, 164, False),  # weight adjustment is capped
        ({"height_cm": 180, "weight_kg": 75, "riding_style": "freestyle", "skill_level": "beginner"}, 152, False),
        ({"height_cm": 190, "weight_kg": 90, "boot_size_eu": 46}, 169, True),
    ],
)
def test_recommend_size(kwargs, ideal, wide):
    rec = recommend_size(**kwargs)
    assert rec.ideal_length_cm == ideal
    assert (rec.min_length_cm, rec.max_length_cm) == (ideal - 3, ideal + 3)
    assert rec.wide_recommended is wide
