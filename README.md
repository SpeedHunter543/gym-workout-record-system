# IronLog — Gym Workout Record System

A distributed web application for recording gym workouts (exercises, sets, reps, weight), tracking goals and personal records, and sharing live activity between members.

| Layer | Technology |
|---|---|
| Frontend client | React 18 (Vite), JavaScript, CSS — `client/` |
| Web server | Node.js + Express: hosts the React build, proxies `/api` and `/socket.io` — `client/server.js` |
| Backend API | Node.js + Express REST API + Socket.IO WebSockets — `server/` |
| Database | MongoDB (Mongoose ODM) |
| Tests | Mocha + Chai at every level: chai-http (API integration), Sinon (test doubles), Testing Library + jsdom (React), Playwright browser (system) |
| DevOps | Git, ESLint, GitHub Actions CI/CD, Docker, Docker Compose, GHCR |

## Quick start (Windows, one click)

1. Unzip the project.
2. Double-click **`start-app.bat`**.

The script will:

- install Node.js LTS with `winget` if it is missing,
- install all npm packages (first run only),
- build the React frontend,
- use your local MongoDB if one is running on port 27017, otherwise start an **embedded MongoDB** that is downloaded automatically and stores data in `server/data/db`,
- start the API (port 4000) and the web server (port 3000) in two minimised windows,
- open **http://localhost:3000** in your browser.

Run **`stop-app.bat`** to stop everything. The first run needs internet access and can take a few minutes.

> Tip: open a second browser (or an incognito window), register another member, and watch the live activity feed, leaderboard, presence list and exercise library update in real time.

## Deploy on Vercel

The frontend (`client/`) and the API (`server/`) are deployed as two separate Vercel projects, with a free MongoDB Atlas database. See [docs/DEPLOY-VERCEL.md](docs/DEPLOY-VERCEL.md) for the steps.

## Run with Docker (distributed, 3 containers)

```bash
cp .env.example .env        # set JWT_SECRET
docker compose up --build   # http://localhost:3000
```

Containers: `mongo` (database) → `api` (Node.js REST + WebSockets) → `web` (Node.js static host + reverse proxy). Each can run on a different machine by changing `MONGO_URI` / `API_URL`.

## Run manually (developers)

```bash
# terminal 1 - API (uses embedded MongoDB when MONGO_URI is empty)
cd server && npm install && npm run dev

# terminal 2 - React dev server with hot reload (proxies to :4000)
cd client && npm install && npm run dev      # http://localhost:5173
```

## Features

- **Security:** registration and login, bcrypt password hashing, JWT auth on every API route and on the WebSocket handshake, password rules, rate limiting on auth endpoints, Helmet security headers, CORS allow-list, input validation (express-validator), NoSQL-injection sanitising, owner-only access to data.
- **CRUD on 4 entities:** Users (profile update/delete), Exercises (shared library), Workouts (with nested exercise entries and sets), Goals.
- **Insights:** total volume, weekly volume chart, muscle split, week streak, estimated 1RM (Epley), automatic PR detection, progress charts per exercise, goals that complete automatically.
- **WebSockets (Socket.IO):** live activity feed, who's online, weekly leaderboard refresh, exercise-library sync across all clients, multi-tab sync for the same user, “high five” messages between members.
- **UI:** responsive dark theme, desktop sidebar and mobile bottom navigation, toasts, confetti on PRs, skeleton loaders.

## Testing

```bash
cd server && npm test              # Mocha + Chai unit + integration (39 tests)
cd server && npm run test:coverage # ~98% line coverage (c8)
cd server && npm run lint && npm run metrics
cd client && npm test              # Mocha + Chai frontend tests (16 tests)
cd e2e && npm install && npx playwright install chromium && npm test   # system tests (7) against a running app
```

See [`docs/`](docs) for the architecture, API reference, test strategy (including UAT) and the DevOps pipeline.

## Project structure

```
├── client/                 React frontend + Node web server
│   ├── src/                pages, components, context (auth, socket, toasts)
│   ├── tests/              Mocha + Chai component & unit tests
│   ├── server.js           static hosting + /api & /socket.io proxy
│   └── Dockerfile
├── server/                 Node.js API
│   ├── src/models          Mongoose schemas (User, Exercise, Workout, Goal, Activity)
│   ├── src/routes          REST endpoints
│   ├── src/services        pure business logic (stats) + activity broadcaster
│   ├── src/socket.js       Socket.IO server (JWT-authenticated)
│   ├── tests/unit|integration
│   ├── scripts/metrics.js  static analysis metrics
│   └── Dockerfile
├── e2e/                    Mocha + Chai system tests (Playwright drives Chromium)
├── docs/                   design & process documentation
├── .github/workflows/ci.yml  CI/CD pipeline
├── docker-compose.yml
├── start-app.bat / stop-app.bat
```
