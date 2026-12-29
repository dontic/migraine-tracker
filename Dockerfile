# Production image: gunicorn serves the Django API and the built React app.

# ── Frontend build ────────────────────────────────────────────────────────────
FROM node:22-alpine AS frontend

WORKDIR /app/frontend

# Copy only the manifests first so this layer caches until deps change
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci

COPY frontend/ ./
RUN npm run build


# ── Python dependencies ───────────────────────────────────────────────────────
FROM python:3.11-slim AS backend

WORKDIR /app/backend

# Needed to compile psycopg2 from source
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    libc6-dev \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

COPY --from=ghcr.io/astral-sh/uv:latest /uv /usr/local/bin/uv

ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy

COPY backend/pyproject.toml backend/uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project


# ── Runtime ───────────────────────────────────────────────────────────────────
FROM python:3.11-slim

WORKDIR /app/backend

RUN apt-get update && apt-get install -y --no-install-recommends \
    libpq5 \
    curl \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --create-home app

ENV PATH="/app/backend/.venv/bin:$PATH" \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

COPY --from=backend /app/backend/.venv ./.venv
COPY backend/ ./
COPY --chmod=755 docker/entrypoint.sh /app/entrypoint.sh
# The settings expect the build at ../frontend/dist, as in the repo
COPY --from=frontend /app/frontend/dist /app/frontend/dist

# Collect Django's static files and add gzipped copies for WhiteNoise to serve.
# The storage health check writes to media/, so the app user must own it.
RUN python manage.py collectstatic --no-input \
    && python -m whitenoise.compress --quiet staticfiles \
    && python -m whitenoise.compress --quiet /app/frontend/dist \
    && install -d -o app -g app media

USER app

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --start-interval=2s \
    CMD curl -fsS -o /dev/null -H "Host: $DOMAIN" http://127.0.0.1:8000/api/health/

ENTRYPOINT ["/app/entrypoint.sh"]
