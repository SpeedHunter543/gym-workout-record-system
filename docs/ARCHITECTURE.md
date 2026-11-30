# Component architecture

```mermaid
flowchart LR
  subgraph Browser["Client machines (any number)"]
    UI["React SPA<br/>pages · components · contexts"]
  end

  subgraph Web["Container: web (Node.js)"]
    STATIC["Express static host<br/>(dist/)"]
    PROXY["Reverse proxy<br/>/api · /socket.io"]
  end

  subgraph API["Container: api (Node.js)"]
    REST["Express REST API<br/>auth · exercises · workouts · goals · stats"]
    MW["Middleware<br/>helmet · cors · rate-limit · JWT · validation · sanitise"]
    SVC["Services<br/>stats (PRs, e1RM, volume) · activity"]
    WS["Socket.IO server<br/>JWT handshake · presence · broadcasts"]
  end

  DB[("Container: mongo<br/>MongoDB")]

  UI -- "HTTPS: HTML/JS/CSS" --> STATIC
  UI -- "REST (JSON + Bearer JWT)" --> PROXY
  UI <-- "WebSocket events" --> PROXY
  PROXY --> REST
  PROXY <--> WS
  REST --> MW --> SVC
  SVC --> WS
  REST -- "Mongoose" --> DB
```

## Components

| Component | Responsibility |
|---|---|
| **React SPA** (`client/src`) | Routing (`react-router`), `AuthContext` (JWT, current user), `SocketContext` (one authenticated socket per tab, presence, live feed), `ToastContext`. Pages: Dashboard, Log workout, History, Exercises, Goals, Progress, Community, Profile. Charts are hand-built SVG. |
| **Web server** (`client/server.js`) | Serves the production build and forwards `/api` and `/socket.io` (including WebSocket upgrades) to the API, so the browser only talks to one origin. |
| **REST API** (`server/src/routes`) | Resource routers with validation chains. All data routes require a JWT; workouts and goals are always filtered by the owner's id. |
| **Services** (`server/src/services`) | `stats.js` contains pure functions (volume, Epley 1RM, PR detection, goal checks, streaks) so they can be unit-tested in isolation. `activity.js` persists an Activity document and broadcasts it. |
| **Socket.IO server** (`server/src/socket.js`) | Verifies the JWT during the handshake, joins each socket to a `user:<id>` room, tracks presence, and exposes `broadcast()` / `toUser()` for the routes. |
| **MongoDB** | Collections: `users`, `exercises`, `workouts` (embedded entries and sets), `goals`, `activities`. |

## Data model

```mermaid
erDiagram
  USER ||--o{ WORKOUT : logs
  USER ||--o{ GOAL : sets
  USER ||--o{ EXERCISE : creates
  USER ||--o{ ACTIVITY : generates
  WORKOUT ||--|{ ENTRY : contains
  ENTRY }o--|| EXERCISE : references
  ENTRY ||--|{ SET : has
  GOAL }o--|| EXERCISE : targets

  USER { ObjectId _id string name string email "unique" string password "bcrypt hash" string role number bodyWeightKg number heightCm }
  EXERCISE { ObjectId _id string name "unique, case-insensitive" string muscleGroup string equipment string description ObjectId createdBy }
  WORKOUT { ObjectId _id ObjectId user string title date date number durationMin string notes number totalVolume }
  ENTRY { ObjectId exercise }
  SET { number reps number weight }
  GOAL { ObjectId _id ObjectId user ObjectId exercise number targetWeight number targetReps date deadline bool achieved date achievedAt }
  ACTIVITY { ObjectId _id ObjectId user string userName string type string message date createdAt }
```

## Real-time events

| Event | Direction | Audience | Trigger |
|---|---|---|---|
| `presence` | server → client | everyone | a socket connects or disconnects |
| `activity` | server → client | everyone | register, workout logged, PR, goal achieved, exercise added |
| `exercise:created / updated / deleted` | server → client | everyone | exercise CRUD |
| `leaderboard:changed` | server → client | everyone | a workout is created, updated or deleted |
| `workouts:changed`, `goals:changed` | server → client | that user's tabs | own data changed (multi-tab sync) |
| `highfive` | client → server → client | one member | “High five” button on the Community page |

## Security design

- Passwords are hashed with bcrypt (cost 10) and never returned (`select: false` + `toJSON`).
- Stateless JWT (`sub`, `name`, `role`, 7-day expiry) is required by REST routes and by the Socket.IO handshake.
- `express-rate-limit` on `/api/auth/*`, `helmet` headers, CORS allow-list, 100 kB body limit.
- `express-validator` on every input; a sanitiser removes `$`-prefixed and dotted keys to block NoSQL operator injection.
- Authorisation: workouts and goals are always queried with `user: req.user.id`; only an exercise's creator (or an admin) can edit or delete it; exercises used by workouts cannot be deleted (HTTP 409).
- Containers run as the non-root `node` user; secrets come from environment variables.
