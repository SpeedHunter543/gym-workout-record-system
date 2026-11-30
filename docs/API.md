# REST API reference

Base URL: `/api`. Except for register, login and health, every request needs `Authorization: Bearer <token>`.
Errors use the shape `{ "error": "message", "details": [{ "field", "message" }] }`.

| Method | Path | Description |
|---|---|---|
| GET | `/health` | Service and database status |
| POST | `/auth/register` | `{ name, email, password }` → `{ token, user }` (201) |
| POST | `/auth/login` | `{ email, password }` → `{ token, user }` |
| GET | `/auth/me` | Current user |
| PUT | `/auth/me` | Update `{ name, bodyWeightKg, heightCm }` |
| DELETE | `/auth/me` | Delete account, workouts and goals (204) |
| GET | `/exercises?muscleGroup=&q=` | List or search the shared library |
| GET | `/exercises/meta` | Allowed muscle groups and equipment |
| GET | `/exercises/:id` | One exercise |
| POST | `/exercises` | `{ name, muscleGroup, equipment?, description? }` (201, 409 if the name exists) |
| PUT | `/exercises/:id` | Update (creator or admin only, otherwise 403) |
| DELETE | `/exercises/:id` | Delete (403 if not the owner, 409 if in use) |
| GET | `/workouts?from=&to=&limit=` | Own workouts, newest first, exercises populated |
| GET | `/workouts/:id` | One own workout |
| POST | `/workouts` | `{ title, date?, durationMin?, notes?, entries:[{ exercise, sets:[{ reps, weight }] }] }` → workout + `prs[]` + `goalsAchieved` |
| PUT | `/workouts/:id` | Update fields and/or entries (volume recalculated) |
| DELETE | `/workouts/:id` | Delete (204) |
| GET | `/goals` | Own goals with `currentBest` and `progress` (%) |
| GET | `/goals/:id` | One goal |
| POST | `/goals` | `{ exercise, targetWeight, targetReps?, deadline? }` |
| PUT | `/goals/:id` | Update, or `{ achieved: true/false }` |
| DELETE | `/goals/:id` | Delete (204) |
| GET | `/stats/summary` | Totals, streak, 8-week volume, muscle split, top records |
| GET | `/stats/progress/:exerciseId` | Per-session e1RM, top weight and volume |
| GET | `/stats/leaderboard` | This week's top 10 members by volume |
| GET | `/stats/activity` | Latest 30 activity items |
