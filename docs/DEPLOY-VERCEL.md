# Deploying on Vercel (frontend + backend)

| Vercel project | URL | Root Directory |
|---|---|---|
| Frontend (React) | https://gym-workout-record-system.vercel.app | *(repo root — `vercel.json` builds `client/`)* |
| Backend (API) | https://gym-workout-record-system-5uwb.vercel.app | `server` |

The browser only talks to the frontend. The root `vercel.json` (and `client/vercel.json`, if Root Directory is set to `client`) forwards `/api/*` to the backend project, so you don't need CORS settings or API URLs in the frontend.

## 1. Database: MongoDB Atlas (free)

Vercel cannot run MongoDB, so the API needs a hosted database.

1. Go to https://cloud.mongodb.com and create a free **M0** cluster.
2. Under **Database Access**, add a user and password.
3. Under **Network Access**, add `0.0.0.0/0`. Vercel has no fixed IP address, so this allows access from anywhere.
4. Under **Connect → Drivers**, copy the connection string and add the database name `ironlog`:
   `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/ironlog?retryWrites=true&w=majority`

## 2. Backend project (`…-5uwb.vercel.app`)

1. Open **Settings → General** and set **Root Directory** to `server`. Leave the Framework Preset as *Other*.
2. Open **Settings → Environment Variables** and add these three:
   - `MONGO_URI` (or `MONGODB_URI`, which the Vercel *MongoDB Atlas* integration under **Storage** adds for you): the Atlas connection string
   - `JWT_SECRET` (optional): a long random string. If it is not set, the API derives one from the database URI.
   - `NODE_ENV`: `production` (optional)
3. Redeploy: go to **Deployments**, open the menu (…), and choose **Redeploy**.
4. Check that it works by opening https://gym-workout-record-system-5uwb.vercel.app/api/health. It should show `{"status":"ok","db":"up",...}`.

## 3. Frontend project (`gym-workout-record-system.vercel.app`)

1. No settings are needed: the `vercel.json` at the repository root installs and builds `client/` and serves `client/dist`. (Alternatively set **Root Directory** to `client`.)
2. Redeploy.
3. Open https://gym-workout-record-system.vercel.app/register, create an account and log a workout.

If the backend URL ever changes, update the `destination` in `client/vercel.json`.

## Live updates (WebSockets)

Vercel functions are serverless, so they can't keep a WebSocket open. On Vercel the app still works fully; the activity feed and leaderboard refresh every 15–20 seconds instead, and the top bar shows **Auto-refresh**.

For true real-time updates (the **Live** label), host the API on Render, which supports WebSockets on its free plan:

1. In Render, choose **New → Blueprint** and pick this repository. It uses `render.yaml`.
2. Set `MONGO_URI` to the same Atlas connection string.
3. In the Vercel **frontend** project, add the environment variable `VITE_SOCKET_URL` with the Render URL, e.g. `https://ironlog-api.onrender.com`. Then redeploy.
