"""Commands run on every start of the hosted backend (bin/render-start.sh)."""

import pytest
from django.contrib.auth import get_user_model
from django.core.management import call_command

from catalog.models import Snowboard, SnowboardVariant

pytestmark = pytest.mark.django_db


def test_seed_demo_if_empty_seeds_only_an_empty_catalog():
    call_command("seed_demo", "--if-empty")
    assert Snowboard.objects.count() == 10

    # A later start must not reset stock that changed through orders.
    SnowboardVariant.objects.update(stock=0)
    call_command("seed_demo", "--if-empty")
    assert not SnowboardVariant.objects.filter(stock__gt=0).exists()


def test_ensure_superuser_creates_once_and_never_changes_the_account(monkeypatch):
    monkeypatch.setenv("DJANGO_SUPERUSER_USERNAME", "admin")
    monkeypatch.setenv("DJANGO_SUPERUSER_PASSWORD", "first-Secret-123")
    call_command("ensure_superuser")
    user = get_user_model().objects.get(username="admin")
    assert user.is_superuser and user.check_password("first-Secret-123")

    # A changed env var must not overwrite a password set later in the admin.
    monkeypatch.setenv("DJANGO_SUPERUSER_PASSWORD", "other-Secret-456")
    call_command("ensure_superuser")
    assert get_user_model().objects.get(username="admin").check_password("first-Secret-123")


def test_ensure_superuser_without_env_does_nothing(monkeypatch):
    monkeypatch.delenv("DJANGO_SUPERUSER_USERNAME", raising=False)
    monkeypatch.delenv("DJANGO_SUPERUSER_PASSWORD", raising=False)
    call_command("ensure_superuser")
    assert not get_user_model().objects.exists()
