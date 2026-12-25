"""
PythonAnywhere WSGI config template for DLL carespace.

Copy this file's contents into:
  /var/www/<your-username>_pythonanywhere_com_wsgi.py
on PythonAnywhere (Web tab -> WSGI configuration file), then update the values
marked below.

This assumes the repo is cloned at:
  /home/<your-username>/DLL-CareSpace/backend
"""

import os
import sys
from pathlib import Path

# --- UPDATE THESE ---
PYTHONANYWHERE_USERNAME = "<your-username>"
PROJECT_ROOT = Path(f"/home/{PYTHONANYWHERE_USERNAME}/DLL-CareSpace/backend")
# --------------------

if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.prod")

# Option A (recommended): put secrets in PROJECT_ROOT/.env (see .env.pythonanywhere.example).
# config.settings.base loads .env automatically when python-dotenv is installed.

# Option B: set env vars here instead of using .env.
# os.environ.setdefault("DJANGO_SECRET_KEY", "replace-with-a-long-random-secret-key")
# os.environ.setdefault("DJANGO_ALLOWED_HOSTS", f"{PYTHONANYWHERE_USERNAME}.pythonanywhere.com")
# os.environ.setdefault("CORS_ALLOWED_ORIGINS", "https://dllcarespace.netlify.app")
# os.environ.setdefault("CSRF_TRUSTED_ORIGINS", "https://dllcarespace.netlify.app")
# os.environ.setdefault("FRONTEND_URL", "https://dllcarespace.netlify.app")

from django.core.wsgi import get_wsgi_application  # noqa: E402

application = get_wsgi_application()
