from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models


class Brand(models.Model):
    name = models.CharField(max_length=100, unique=True)
    slug = models.SlugField(unique=True)
    country = models.CharField(max_length=2, blank=True, help_text="ISO 3166-1 alpha-2")
    description = models.TextField(blank=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class Category(models.Model):
    name = models.CharField(max_length=100, unique=True)
    slug = models.SlugField(unique=True)
    description = models.TextField(blank=True)

    class Meta:
        ordering = ["name"]
        verbose_name_plural = "categories"

    def __str__(self):
        return self.name


class Snowboard(models.Model):
    class Profile(models.TextChoices):
        CAMBER = "camber", "Camber"
        ROCKER = "rocker", "Rocker"
        FLAT = "flat", "Flat"
        HYBRID_CAMBER = "hybrid_camber", "Hybrid Camber"
        HYBRID_ROCKER = "hybrid_rocker", "Hybrid Rocker"

    class Shape(models.TextChoices):
        TWIN = "twin", "True Twin"
        DIRECTIONAL_TWIN = "directional_twin", "Directional Twin"
        DIRECTIONAL = "directional", "Directional"
        TAPERED = "tapered", "Tapered"

    class SkillLevel(models.TextChoices):
        BEGINNER = "beginner", "Beginner"
        INTERMEDIATE = "intermediate", "Intermediate"
        ADVANCED = "advanced", "Advanced"
        EXPERT = "expert", "Expert"

    class Gender(models.TextChoices):
        UNISEX = "unisex", "Unisex"
        WOMEN = "women", "Women"
        KIDS = "kids", "Kids"

    name = models.CharField(max_length=150)
    slug = models.SlugField(max_length=170, unique=True)
    brand = models.ForeignKey(Brand, on_delete=models.PROTECT, related_name="snowboards")
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name="snowboards")
    season = models.CharField(max_length=9, help_text="e.g. 2026/27")
    description = models.TextField(blank=True)
    profile = models.CharField(max_length=20, choices=Profile.choices)
    shape = models.CharField(max_length=20, choices=Shape.choices)
    flex = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(10)],
        help_text="1 = very soft, 10 = very stiff",
    )
    skill_level = models.CharField(max_length=20, choices=SkillLevel.choices)
    gender = models.CharField(max_length=10, choices=Gender.choices, default=Gender.UNISEX)
    price = models.DecimalField(max_digits=8, decimal_places=2)
    is_active = models.BooleanField(default=True, help_text="Visible in the storefront")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.brand} {self.name} ({self.season})"

    # The properties below iterate over prefetched relations, so list views
    # should use prefetch_related("variants", "images").

    @property
    def in_stock(self) -> bool:
        return any(variant.stock > 0 for variant in self.variants.all())

    @property
    def primary_image(self):
        return next(iter(self.images.all()), None)


class SnowboardVariant(models.Model):
    snowboard = models.ForeignKey(Snowboard, on_delete=models.CASCADE, related_name="variants")
    sku = models.CharField(max_length=40, unique=True)
    length_cm = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(80), MaxValueValidator(200)]
    )
    is_wide = models.BooleanField(default=False)
    waist_width_mm = models.PositiveSmallIntegerField(null=True, blank=True)
    stock = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["length_cm", "is_wide"]
        constraints = [
            models.UniqueConstraint(
                fields=["snowboard", "length_cm", "is_wide"], name="unique_board_size"
            ),
        ]

    def __str__(self):
        return f"{self.snowboard.name} {self.length_cm}{'W' if self.is_wide else ''}"

    @property
    def in_stock(self) -> bool:
        return self.stock > 0


class ProductImage(models.Model):
    snowboard = models.ForeignKey(Snowboard, on_delete=models.CASCADE, related_name="images")
    url = models.URLField(help_text="CDN / asset URL")
    alt_text = models.CharField(max_length=200, blank=True)
    position = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["position", "id"]

    def __str__(self):
        return self.alt_text or self.url
