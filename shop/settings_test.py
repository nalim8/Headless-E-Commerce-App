"""Settings for pytest (see pytest.ini): self-contained, no .env required."""

import os

# Must be set before the base settings run their checks.
os.environ.setdefault("DJANGO_SECRET_KEY", "test-only-insecure-key")

from shop.settings import *  # noqa: E402, F403
from shop.settings import DATABASES, STORAGES  # noqa: E402

# API requests run in worker threads with their own DB connections. Close
# them after every request so the test database can be dropped at the end.
DATABASES["default"]["CONN_MAX_AGE"] = 0

# No `collectstatic` in tests: plain storage instead of the hashed manifest.
STORAGES = {**STORAGES, "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"}}
WHITENOISE_USE_FINDERS = True
WHITENOISE_AUTOREFRESH = True
