# Backend

Django 5 + Django REST Framework on Python 3.11, with Postgres, Redis and Celery. Dependencies are managed with `uv`.

## Commands

Run from the host. Never use the host's Python or `uv`.

```bash
docker exec migraine-tracker-backend uv run python manage.py check
docker exec migraine-tracker-backend uv run python manage.py test
docker exec migraine-tracker-backend uv run python manage.py test migraine        # one app
docker exec migraine-tracker-backend uv run python manage.py makemigrations
docker exec migraine-tracker-backend uv run python manage.py migrate
docker exec migraine-tracker-backend uv run python manage.py seed_sample_data   # sample episodes
docker exec -d migraine-tracker-backend uv run python manage.py runserver 0.0.0.0:8000
docker exec migraine-tracker-backend uv add <package>
```

- Bind the dev server to `0.0.0.0`, otherwise neither the host nor the frontend container can reach it.
- `.devcontainer/setup.sh` runs `migrate` and `seed_sample_data` when the container is created. After that, run `migrate` yourself.
- `seed_sample_data` gives `admin` 45 sample episodes (`--user <name>` for another user). It skips users who already have episodes and only runs with `DEBUG` on.
- Migrations create a default `admin` / `admin` user.

## Layout

- `core/`: settings, root URLs, Celery app.
- `authentication/`: custom `User` model (`AUTH_USER_MODEL`) and the login, logout, profile and password endpoints.
- `migraine/`: episodes, triggers, medications and symptoms.
- `docker/`: production image and entrypoints. Not used in development.

## Conventions

- **Data is per user.** Filter every queryset by `request.user` and set the owner in `perform_create`. Related-object fields in write serializers must also be limited to the user's own rows (see `MigraineEpisodeWriteSerializer.__init__`).
- Authentication uses sessions with CSRF, not tokens. Endpoints require login by default.
- Episodes use separate list, detail and write serializers, chosen in `get_serializer_class`.
- Viewsets allow PUT but not PATCH.
- The frontend client is generated from the OpenAPI schema. Annotate `APIView`s and custom actions with `@extend_schema`, tag endpoints, and return `.none()` from `get_queryset` when `swagger_fake_view` is set.
- Models use Postgres-only `ArrayField`, so the SQLite fallback in the settings doesn't work for this app.
- Setting `DOMAIN` switches the settings to production mode. Leave it unset in development.
- Celery tasks run synchronously when `DEBUG` is on, so no worker is needed.
- Configuration comes from `.env`. Document new variables in `.env.template` and never commit `.env`.
- Code is formatted with Black through the VS Code extension. It isn't a project dependency.
