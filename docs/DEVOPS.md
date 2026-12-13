# DevOps pipeline

## Code repository

- Git repository hosted on GitHub. The monorepo contains `server/`, `client/`, `e2e/`, `docs/` and the pipeline in `.github/workflows/ci.yml`.
- Branching: `main` is always deployable, `develop` is for integration, and features are built on `feature/<name>` branches.
- Every change goes through a pull request into `develop` or `main`, and the pipeline must pass before merging (enforce this with branch protection: required status checks and at least one review).
- Commits follow Conventional Commits (`feat:`, `fix:`, `test:`, `docs:`, `ci:`).
- Lockfiles (`package-lock.json`) are committed so `npm ci` installs the same dependencies everywhere.

## CI/CD pipeline (GitHub Actions)

```mermaid
flowchart LR
  P[Push / PR] --> SA[Static analysis<br/>ESLint · metrics · npm audit]
  P --> ST[API tests<br/>unit + integration<br/>MongoDB service]
  P --> CT[Frontend tests<br/>Mocha + Chai + build]
  ST --> E2E[System tests<br/>Mocha + Chai + Playwright]
  CT --> E2E
  SA --> D[Docker: build, run 3 containers,<br/>CPU/memory stats, push to GHCR]
  E2E --> D
  D --> DEP[Vercel production check<br/>frontend + /api/health]
```

| Stage | Runs on | What it does | Output |
|---|---|---|---|
| Static analysis | every push and PR | `npm ci`, ESLint for both apps, `metrics.js` (LOC, complexity, warnings), `npm audit` | `static-analysis` artifact (eslint.json, metrics.json) |
| API tests | every push and PR | MongoDB 7 service container, unit tests, then integration tests with coverage | `api-coverage` artifact (lcov) |
| Frontend tests | every push and PR | Mocha + Chai with c8 coverage, production `vite build` | `web-dist` artifact |
| System tests | after both test jobs | Builds the client, starts the API and web servers, waits for `/api/health`, runs the Mocha + Chai system tests (Playwright drives Chromium, desktop and mobile) | JUnit report, server logs |
| Docker | after static analysis and system tests | Builds the `api` and `web` images, starts `mongo`, `api` and `web` with Docker Compose, prints `docker compose ps` and `docker stats` (CPU and memory per container), smoke-tests the web container, then (on `main`) pushes the images to GitHub Container Registry | Container images, resource usage in the log |
| Vercel production check | after Docker, `main` only | Vercel's Git integration deploys every push to `main`; this job waits, then checks the live frontend and `/api/health` (database up) | Pass/fail of the live site |

Failing a stage stops later stages, so broken code never produces an image. Each image tagged with a commit SHA can be redeployed later to roll back.

## Environments and configuration

| Variable | Used by | Purpose |
|---|---|---|
| `MONGO_URI` | api | MongoDB connection (if empty, an embedded MongoDB is used for local runs) |
| `JWT_SECRET` | api | Token signing key, stored as a secret |
| `CORS_ORIGIN` | api | Allowed browser origins |
| `API_URL` | web | Where the web server proxies `/api` and `/socket.io` |
| `PORT` | api, web | Listening port |

- **Local, one click:** `start-app.bat` (Node processes plus embedded or local MongoDB).
- **Local, containers:** `docker compose up --build` (3 containers).
- **Production:** the same `docker-compose.yml` on a VM, using the GHCR images pulled by the deploy job. The API, web server and database can run on separate hosts by changing `MONGO_URI` and `API_URL`.
