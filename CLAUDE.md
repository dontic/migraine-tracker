# Migraine Tracker

Full-stack app for logging migraine episodes, triggers, symptoms and medications.

- `backend/`: Django 5 + DRF API. See `backend/CLAUDE.md`.
- `frontend/`: React 19 + Vite SPA. See `frontend/CLAUDE.md`.
- `Dockerfile`: the single **production** image. gunicorn serves the API and the built frontend.
- `docker-compose.yml`: **production** stack (the app and Postgres). Not used for development.

## Running commands

Claude Code runs on the host. The runtimes live in two devcontainers with the repo bind-mounted, so edit files on the host and **run every backend or frontend command through `docker exec`**. Never run `python`, `uv`, `node`, `npm` or `npx` for this project directly on the host.

| Side     | Prefix                                  | Default directory                        |
| -------- | --------------------------------------- | ---------------------------------------- |
| Backend  | `docker exec migraine-tracker-backend`  | `/workspaces/migraine-tracker/backend`   |
| Frontend | `docker exec migraine-tracker-frontend` | `/workspaces/migraine-tracker/frontend`  |

- Paths in the commands are relative to those directories, not to the repo root.
- Wrap pipes, `&&` and redirects in `sh -c '...'` if they must run inside the container.
- Use `docker exec -d` for long-running processes such as dev servers. Check first whether one is already running.
- `git` and `gh` run on the host.

## Starting the devcontainers

First check what is running with `docker ps -a --filter name=migraine-tracker`. If the containers are missing or stopped, start them with the Dev Containers CLI from the repo root on the host. VS Code is not needed. Start the backend first, because it creates the network the frontend joins:

```bash
npx -y @devcontainers/cli up --workspace-folder backend
npx -y @devcontainers/cli up --workspace-folder frontend
```

- `up` creates the containers, or starts the existing ones, and installs dependencies on creation. `npx` here is the one exception to the rule about host commands.
- After changing anything in `.devcontainer/`, add `--remove-existing-container` to recreate that side. Database data is kept in a volume.
- Creating the backend container also runs the migrations and adds sample data for `admin` (see `backend/CLAUDE.md`).
- If `up` fails, report the error. Don't fall back to running the project on the host.

To stop everything:

```bash
docker stop migraine-tracker-frontend migraine-tracker-backend migraine-tracker-backend-postgres-1
```

## Networking

Both containers share the `migraine-tracker-devnet` network, where the backend is reachable as `django`, plus `postgres`. Ports 8000 (Django) and 5173 (Vite) are published on the host's `127.0.0.1`, so the app opens at `http://localhost:5173`. Over SSH, VS Code forwards both ports to the user's machine. Keep these port numbers: the backend's CSRF settings expect port 5173. If `up` fails because a port is taken, another project is probably using it; tell the user instead of stopping it.

Containers reach each other by service name, not `localhost`:

```bash
docker exec migraine-tracker-frontend curl -s http://django:8000/api/health/
```

## Full-stack features

The frontend API client is generated from the backend's OpenAPI schema, so work in this order:

1. Change the backend: models, migration, serializers, views, URLs. Test it.
2. Make sure the Django dev server is running on `0.0.0.0:8000`.
3. Regenerate the client: `docker exec migraine-tracker-frontend bash scripts/update-api.sh`
4. Build the UI on the generated functions and types.
5. Run the checks listed in both `CLAUDE.md` files.

Django serves everything under `/api/`, including the admin and static files. The prefix is set once in `backend/core/urls.py` and once as the base URL in `frontend/src/api/axios.ts`, and is trimmed from the OpenAPI paths. Don't repeat it in app URLs or frontend calls.

The app and API always share an origin, so there is no CORS setup. In development Vite proxies `/api` to Django. In production Django serves the frontend build with WhiteNoise and returns `index.html` for every other path.

## Releases

Pushing a semver tag without a `v` prefix (e.g. `1.0.2`) on a `main` commit runs `.github/workflows/release.yml`. It pushes the `migraine-tracker` image to Docker Hub and creates a GitHub release with notes built from the commit messages. `docker-compose.yml` runs that image and doesn't build from source; its settings come from a root `.env` (see `.env.example`), where `VERSION` pins a release.

## Commits

Prefix messages with the affected side: `backend: ...`, `frontend: ...` or `backend and frontend: ...`.


## Conventions

- When coding something new always open a new branch
- When a branch is finished always merge via PR
- Never coauthor as Claude
- Always use conventional commits
- Only perform git push when explicitly ordered