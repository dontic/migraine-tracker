# Migraine Tracker

A self-hosted web app for logging migraine episodes, triggers, symptoms and medications.

## Features

- **Detailed episode log:** record timing, migraine type, pain and disability levels, aura, sleep, stress and notes.
- **3D brain picker:** mark where the headache is on an interactive model.
- **Medication tracking:** log the dose, when you took it relative to the start of the episode, and how well it worked.
- **Your own lists:** manage your triggers, symptoms and medications.
- **Activity heatmap:** see your migraine days at a glance on the home page.
- **Private per user:** each account only sees its own data, on your own server.

## Self-hosting

You need Docker with Compose, a domain, and a reverse proxy that provides HTTPS. Login doesn't work over plain HTTP, because production cookies are HTTPS-only.

1. Download the compose file and the settings template:

   ```bash
   mkdir migraine-tracker && cd migraine-tracker
   curl -O https://raw.githubusercontent.com/dontic/migraine-tracker/main/docker-compose.yml
   curl -o .env https://raw.githubusercontent.com/dontic/migraine-tracker/main/.env.example
   ```

2. Fill in the required values in `.env`:

   | Setting             | Value                                                       |
   | ------------------- | ----------------------------------------------------------- |
   | `DOMAIN`            | Your domain without `https://`, e.g. `migraine.example.com` |
   | `DJANGO_SECRET_KEY` | A long random string, e.g. from `openssl rand -hex 32`      |
   | `POSTGRES_PASSWORD` | Another random string. Set it before the first start        |

3. Start the app:

   ```bash
   docker compose up -d
   ```

4. Point your HTTPS reverse proxy at port 80 of this machine and pass on the original `Host` header. To use another port, set `HTTP_PORT` in `.env`.

5. Open your domain and log in as `admin` with the password `admin`.

> [!WARNING]
> Change the default password in **Settings** straight away, before anyone else can reach the app.

There is no sign-up page. Add more users in the Django admin at `https://<your-domain>/api/admin/`.

### Updating

```bash
docker compose pull
docker compose up -d
```

Database migrations run automatically when the backend starts. Back up first:

```bash
docker compose exec -T postgres pg_dump -U migraine migraine > backup.sql
```

To stay on a specific [release](https://github.com/dontic/migraine-tracker/releases), set it in `.env`, for example `VERSION=1.0.0`.

## Development

| Part     | Stack                                                                 |
| -------- | --------------------------------------------------------------------- |
| Backend  | Python 3.11, Django 5, Django REST Framework, Celery, Postgres, Redis |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, shadcn/ui, Three.js       |

Development runs in two devcontainers, so you only need Docker and Node.js (for the Dev Containers CLI) on your machine. The root `docker-compose.yml` is for production only.

1. Start the containers from the repo root, backend first. This installs the dependencies, runs the migrations and adds sample data:

   ```bash
   npx -y @devcontainers/cli up --workspace-folder backend
   npx -y @devcontainers/cli up --workspace-folder frontend
   ```

2. Start the dev servers:

   ```bash
   docker exec -d migraine-tracker-backend uv run python manage.py runserver 0.0.0.0:8000
   docker exec -d migraine-tracker-frontend npm run dev
   ```

3. Open <http://localhost:5173> and log in as `admin` / `admin`. The API docs are at <http://localhost:8000/api/schema/swagger-ui/>.

### Checks

```bash
docker exec migraine-tracker-backend uv run python manage.py test
docker exec migraine-tracker-frontend npm run build
docker exec migraine-tracker-frontend npm run lint
```

### API client

The frontend's API client is generated from the backend's OpenAPI schema. After changing the API, regenerate it with the Django dev server running:

```bash
docker exec migraine-tracker-frontend bash scripts/update-api.sh
```

More detail on the layout and conventions is in [`backend/CLAUDE.md`](backend/CLAUDE.md) and [`frontend/CLAUDE.md`](frontend/CLAUDE.md).

## Releasing

Push a semver tag without a `v` prefix from `main`:

```bash
git tag 1.0.0
git push origin 1.0.0
```

The [release workflow](.github/workflows/release.yml) then publishes the [backend](https://hub.docker.com/r/dontic/migraine-tracker-backend) and [frontend](https://hub.docker.com/r/dontic/migraine-tracker-frontend) images to Docker Hub and creates a GitHub release. It needs a `DOCKERHUB_USERNAME` repository variable and a `DOCKERHUB_TOKEN` repository secret.

## Disclaimer

This is a personal logging tool, not a medical device. It doesn't give medical advice.

## Credits

The 3D brain model is derived from the [ENIGMA Toolbox](https://github.com/MICA-MNI/ENIGMA) (BSD 3-Clause). See [its README](frontend/src/assets/brain/README.md) for details and the license.
