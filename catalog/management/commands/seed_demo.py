from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils.text import slugify

from catalog.models import Brand, Category, ProductImage, Snowboard, SnowboardVariant

# Older seed runs created placeholder images; the storefront now renders a
# generated graphic for boards without a photo.
PLACEHOLDER_IMAGE_HOST = "placehold.co"

BRANDS = [
    ("Nordkamm Boards", "DE", "Handgefertigt in den bayerischen Alpen."),
    ("Powder Lab", "CA", "Shapes mit maximalem Auftrieb für Powder-Tage."),
    ("Alpine Forge", "AT", "Präzisionsboards für Piste und Carving."),
    ("Driftline", "US", "Im Park geboren, auf der Straße getestet."),
]

CATEGORIES = [
    ("All-Mountain", "Ein Board für den ganzen Berg."),
    ("Freestyle", "Park, Rails und verspielte Tricks."),
    ("Freeride", "Steile Lines und weite Schwünge."),
    ("Powder", "Maximaler Auftrieb im Tiefschnee."),
    ("Splitboard", "Aufsteigen und abfahren im Backcountry."),
]

# name, brand, category, profile, shape, flex, skill, gender, price, lengths
BOARDS = [
    ("Gipfelstürmer", "Nordkamm Boards", "All-Mountain", "hybrid_camber", "directional_twin", 6, "intermediate", "unisex", "549.00", [150, 154, 157, 160, 163]),
    ("Talwind", "Nordkamm Boards", "All-Mountain", "hybrid_rocker", "twin", 4, "beginner", "women", "429.00", [140, 144, 147, 150]),
    ("Deep Field", "Powder Lab", "Powder", "hybrid_rocker", "tapered", 6, "advanced", "unisex", "649.00", [152, 156, 160, 164]),
    ("Fishbone", "Powder Lab", "Powder", "rocker", "tapered", 5, "intermediate", "unisex", "579.00", [148, 153, 158]),
    ("Skintrack Pro", "Powder Lab", "Splitboard", "camber", "directional", 7, "expert", "unisex", "899.00", [156, 160, 164]),
    ("Edge Theory", "Alpine Forge", "Freeride", "camber", "directional", 8, "expert", "unisex", "699.00", [156, 159, 162, 165]),
    ("Couloir", "Alpine Forge", "Freeride", "hybrid_camber", "directional", 7, "advanced", "unisex", "619.00", [154, 158, 161]),
    ("Rail Rat", "Driftline", "Freestyle", "flat", "twin", 3, "intermediate", "unisex", "399.00", [146, 150, 153, 156]),
    ("Butter Knife", "Driftline", "Freestyle", "hybrid_rocker", "twin", 2, "beginner", "unisex", "359.00", [142, 147, 151, 155]),
    ("Grom Shred", "Driftline", "All-Mountain", "flat", "twin", 2, "beginner", "kids", "229.00", [110, 120, 130]),
]


class Command(BaseCommand):
    help = "Populate the catalog with demo snowboards (idempotent; resets demo stock)."

    def add_arguments(self, parser):
        parser.add_argument(
            "--if-empty",
            action="store_true",
            help="Only seed when the catalog has no snowboards yet (safe to run on every deploy).",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        if options["if_empty"] and Snowboard.objects.exists():
            self.stdout.write("Catalog not empty, skipping demo data.")
            return
        brands = {
            name: Brand.objects.update_or_create(
                slug=slugify(name), defaults={"name": name, "country": country, "description": desc}
            )[0]
            for name, country, desc in BRANDS
        }
        categories = {
            name: Category.objects.update_or_create(
                slug=slugify(name), defaults={"name": name, "description": desc}
            )[0]
            for name, desc in CATEGORIES
        }

        for i, (name, brand, category, profile, shape, flex, skill, gender, price, lengths) in enumerate(BOARDS):
            board, _ = Snowboard.objects.update_or_create(
                slug=slugify(f"{brand} {name}"),
                defaults={
                    "name": name,
                    "brand": brands[brand],
                    "category": categories[category],
                    "season": "2026/27",
                    "description": f"Das {name} von {brand}. {categories[category].description}",
                    "profile": profile,
                    "shape": shape,
                    "flex": flex,
                    "skill_level": skill,
                    "gender": gender,
                    "price": Decimal(price),
                },
            )
            prefix = "".join(word[0] for word in f"{brand} {name}".split()).upper()
            for j, length in enumerate(lengths):
                sizes = [False, True] if length >= 156 and gender == "unisex" else [False]
                for is_wide in sizes:
                    SnowboardVariant.objects.update_or_create(
                        snowboard=board,
                        length_cm=length,
                        is_wide=is_wide,
                        defaults={
                            "sku": f"{prefix}-{length}{'W' if is_wide else ''}-27",
                            "waist_width_mm": 245 + (length - 150) // 3 + (13 if is_wide else 0),
                            "stock": (i + j * 3) % 7,
                        },
                    )

        ProductImage.objects.filter(url__contains=PLACEHOLDER_IMAGE_HOST).delete()

        self.stdout.write(
            self.style.SUCCESS(
                f"Seeded {Brand.objects.count()} brands, {Category.objects.count()} categories, "
                f"{Snowboard.objects.count()} snowboards, {SnowboardVariant.objects.count()} variants."
            )
        )
