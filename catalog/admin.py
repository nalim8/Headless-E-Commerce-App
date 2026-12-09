from django.contrib import admin
from django.db.models import Sum

from .models import Brand, Category, ProductImage, Snowboard, SnowboardVariant


@admin.register(Brand)
class BrandAdmin(admin.ModelAdmin):
    list_display = ["name", "country"]
    search_fields = ["name"]
    prepopulated_fields = {"slug": ["name"]}


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ["name", "slug"]
    prepopulated_fields = {"slug": ["name"]}


class VariantInline(admin.TabularInline):
    model = SnowboardVariant
    extra = 1
    fields = ["sku", "length_cm", "is_wide", "waist_width_mm", "stock"]


class ImageInline(admin.TabularInline):
    model = ProductImage
    extra = 1
    fields = ["url", "alt_text", "position"]


@admin.register(Snowboard)
class SnowboardAdmin(admin.ModelAdmin):
    list_display = ["name", "brand", "category", "season", "price", "total_stock", "is_active"]
    list_filter = ["is_active", "brand", "category", "season", "profile", "skill_level", "gender"]
    list_editable = ["price", "is_active"]
    search_fields = ["name", "brand__name", "variants__sku"]
    prepopulated_fields = {"slug": ["name"]}
    list_select_related = ["brand", "category"]
    inlines = [VariantInline, ImageInline]
    fieldsets = [
        (None, {"fields": ["name", "slug", "brand", "category", "season", "description"]}),
        ("Specs", {"fields": ["profile", "shape", "flex", "skill_level", "gender"]}),
        ("Sales", {"fields": ["price", "is_active"]}),
    ]

    def get_queryset(self, request):
        return super().get_queryset(request).annotate(_total_stock=Sum("variants__stock"))

    @admin.display(description="Stock", ordering="_total_stock")
    def total_stock(self, obj):
        return obj._total_stock or 0
