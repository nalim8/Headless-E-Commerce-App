from django.contrib import admin, messages

from .models import Cart, CartItem, Order, OrderItem
from .services import InvalidStatusTransition, change_order_status


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    can_delete = False
    fields = ["product_name", "sku", "length_cm", "is_wide", "unit_price", "quantity"]
    readonly_fields = fields

    def has_add_permission(self, request, obj=None):
        return False


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ["number", "created_at", "email", "last_name", "total", "status"]
    list_filter = ["status", "country", "created_at"]
    search_fields = ["number", "email", "last_name"]
    date_hierarchy = "created_at"
    # Status changes go through the actions below, which enforce
    # Order.ALLOWED_TRANSITIONS and restock cancelled orders.
    readonly_fields = ["number", "status", "currency", "subtotal", "shipping", "total", "created_at", "updated_at"]
    fieldsets = [
        (None, {"fields": ["number", "status", "created_at", "updated_at"]}),
        ("Customer", {"fields": ["email", "phone", "first_name", "last_name"]}),
        ("Shipping address", {"fields": ["street", "postal_code", "city", "country"]}),
        ("Totals", {"fields": ["currency", "subtotal", "shipping", "total"]}),
    ]
    inlines = [OrderItemInline]
    actions = ["mark_paid", "mark_shipped", "cancel_orders"]

    def _change_status(self, request, queryset, status: str) -> None:
        changed, refused = 0, []
        for order in queryset:
            try:
                change_order_status(order, status)
                changed += 1
            except InvalidStatusTransition as exc:
                refused.append(str(exc))
        if changed:
            self.message_user(request, f"{changed} order(s) set to {Order.Status(status).label}.", messages.SUCCESS)
        for reason in refused:
            self.message_user(request, f"Skipped {reason}", messages.WARNING)

    @admin.action(description="Mark selected orders as paid")
    def mark_paid(self, request, queryset):
        self._change_status(request, queryset, Order.Status.PAID)

    @admin.action(description="Mark selected orders as shipped (paid orders only)")
    def mark_shipped(self, request, queryset):
        self._change_status(request, queryset, Order.Status.SHIPPED)

    @admin.action(description="Cancel selected orders and restock (not yet shipped)")
    def cancel_orders(self, request, queryset):
        self._change_status(request, queryset, Order.Status.CANCELLED)
