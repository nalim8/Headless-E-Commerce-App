from django.contrib import admin
from django.shortcuts import redirect
from django.templatetags.static import static
from django.urls import path
from django.views.generic import RedirectView

admin.site.site_header = "Snowboard Shop Backoffice"
admin.site.site_title = "Snowboard Shop"

urlpatterns = [
    path("admin/", admin.site.urls),
    # Browsers (and the /docs page) request /favicon.ico from the site root.
    # Resolved per request: with hashed static names the URL depends on collectstatic.
    path("favicon.ico", lambda request: redirect(static("favicon.ico"))),
    path("", RedirectView.as_view(url="/docs", permanent=False)),
]
