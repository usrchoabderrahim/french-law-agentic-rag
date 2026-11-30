"""Réglages Django du backend de l'assistant juridique Agentic RAG.

Toutes les valeurs sensibles ou dépendantes de l'environnement viennent des variables
d'environnement (ou du fichier `.env` à la racine du dépôt, jamais versionné).
"""
from __future__ import annotations

import os
import sys
from datetime import timedelta
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent          # …/backend
REPO_ROOT = BASE_DIR.parent                                # …/french-law-agentic-rag


def _load_env(path: Path) -> None:
    """Lit un `.env` local (même format que scripts/ask_agent.py) ; l'environnement réel prime."""
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        key, sep, value = line.strip().partition("=")
        if sep and key and not key.startswith("#"):
            os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


_load_env(REPO_ROOT / ".env")

# `src/` importable, et chemins relatifs de src/retrieval/config.py (data/embeddings) résolus
# depuis la racine du dépôt.
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))


def _anchor_rag_paths() -> None:
    """Rend absolus les chemins de corpus de src/retrieval/config.py (dict modifié en place :
    loader.py et les tests partagent le même objet). Aucun fichier de src/ n'est modifié."""
    from src.retrieval import config as retrieval_config

    for name, folder in list(retrieval_config.CORPORA.items()):
        if not folder.is_absolute():
            retrieval_config.CORPORA[name] = REPO_ROOT / folder


_anchor_rag_paths()
# Pas de os.chdir ici : l'auto-reload de runserver relance « manage.py » depuis le répertoire
# courant. Le changement de répertoire (autres chemins relatifs de src/, ex. index Chroma) est
# fait par api.rag_service.get_rag() juste avant de charger le vrai agent.


def env_bool(name: str, default: bool = False) -> bool:
    return os.getenv(name, "1" if default else "0").strip().lower() in {"1", "true", "yes", "on"}


def env_list(name: str, default: str = "") -> list[str]:
    return [item.strip() for item in os.getenv(name, default).split(",") if item.strip()]


DEBUG = env_bool("DJANGO_DEBUG", True)
SECRET_KEY = os.getenv("DJANGO_SECRET_KEY") or (
    "dev-insecure-key-change-me-in-production-0123456789" if DEBUG else None
)
if not SECRET_KEY:
    raise RuntimeError("DJANGO_SECRET_KEY est obligatoire quand DJANGO_DEBUG=0.")
ALLOWED_HOSTS = env_list("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1,testserver")

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "corsheaders",
    "rest_framework",
    "api",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

# --- Base de données ------------------------------------------------------------
# SQLite en développement ; PostgreSQL si DB_ENGINE=postgres (psycopg est dans pyproject).
if os.getenv("DB_ENGINE", "sqlite") == "postgres":
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.postgresql",
            "NAME": os.getenv("DB_NAME", "rag"),
            "USER": os.getenv("DB_USER", "rag"),
            "PASSWORD": os.getenv("DB_PASSWORD", ""),
            "HOST": os.getenv("DB_HOST", "localhost"),
            "PORT": os.getenv("DB_PORT", "5432"),
        }
    }
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
            # le worker et les requêtes de polling écrivent en même temps
            "OPTIONS": {"timeout": 20},
        }
    }

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "fr"
TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# --- API ------------------------------------------------------------------------
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        # l'ordre compte : un JWT présent l'emporte sur X-Visitor-Id (§ 7)
        "rest_framework_simplejwt.authentication.JWTAuthentication",
        "api.authentication.VisitorAuthentication",
    ],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.AllowAny"],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_PARSER_CLASSES": ["rest_framework.parsers.JSONParser"],
    "EXCEPTION_HANDLER": "api.errors.exception_handler",
    "DATETIME_FORMAT": "%Y-%m-%dT%H:%M:%SZ",
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=int(os.getenv("JWT_ACCESS_MINUTES", "30"))),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=int(os.getenv("JWT_REFRESH_DAYS", "7"))),
    "SIGNING_KEY": os.getenv("JWT_SIGNING_KEY", SECRET_KEY),
    "AUTH_HEADER_TYPES": ("Bearer",),
}

# --- CORS : uniquement l'origine du frontend ---------------------------------------
from corsheaders.defaults import default_headers  # noqa: E402

CORS_ALLOWED_ORIGINS = env_list("CORS_ALLOWED_ORIGINS",
                                "http://localhost:5173,http://localhost:3000")  # 5173 : Vite
CORS_ALLOW_HEADERS = (*default_headers, "x-visitor-id")

# --- Agent RAG --------------------------------------------------------------------
RAG_FAKE = env_bool("RAG_FAKE")
RAG_EXECUTOR = os.getenv("RAG_EXECUTOR", "thread")        # thread | celery
RAG_WORKERS = int(os.getenv("RAG_WORKERS", "2"))
RAG_WARMUP = env_bool("RAG_WARMUP", True)                 # charger l'agent au démarrage
RATE_LIMIT_VISITOR = int(os.getenv("RATE_LIMIT_VISITOR", "10"))   # questions / heure
RATE_LIMIT_ADMIN = int(os.getenv("RATE_LIMIT_ADMIN", "60"))
RATE_LIMIT_WINDOW_SECONDS = 3600

# --- Celery (RAG_EXECUTOR=celery) ------------------------------------------------------
CELERY_BROKER_URL = os.getenv("CELERY_BROKER_URL", "redis://localhost:6379/0")
CELERY_RESULT_BACKEND = None
CELERY_TASK_ACKS_LATE = True
CELERY_WORKER_PREFETCH_MULTIPLIER = 1

if RAG_EXECUTOR == "celery":
    # cache partagé web/worker : le worker y signale que l'agent est chargé (rag_ready)
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.redis.RedisCache",
            "LOCATION": os.getenv("CACHE_URL", CELERY_BROKER_URL),
        }
    }

# --- Journalisation : job_id, durée, statut, cause — jamais la clé --------------------
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {"plain": {"format": "%(asctime)s %(levelname)s %(name)s %(message)s"}},
    "handlers": {"console": {"class": "logging.StreamHandler", "formatter": "plain"}},
    "loggers": {"api": {"handlers": ["console"], "level": os.getenv("API_LOG_LEVEL", "INFO")}},
}
