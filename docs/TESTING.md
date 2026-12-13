# Testing strategy

| Level | Tool | Location | What it covers | Result |
|---|---|---|---|---|
| Unit (API) | Mocha + Chai + Sinon | `server/tests/unit` | Pure stats functions (volume, Epley 1RM, PR detection, goal checks, streaks), JWT middleware, error mapping, NoSQL sanitiser | 17 tests ✔ |
| Integration (API) | Mocha + Chai + chai-http + real MongoDB | `server/tests/integration` | Every REST endpoint against a database: auth, validation, CRUD for exercises/workouts/goals, ownership rules, PRs and goal auto-completion, stats, plus Socket.IO auth, presence and broadcasts with real socket clients | 22 tests ✔ |
| Unit/component (frontend) | Mocha + Chai + Testing Library + jsdom | `client/tests` | Utilities, UI primitives (two-step delete, modal keyboard handling), the API client (token header, error handling, 401 logout), login/register forms | 16 tests ✔ |
| System (end-to-end) | Mocha + Chai + Playwright | `e2e/tests` | The full distributed stack through a real browser: smoke checks, auth flows, workout create/view/edit/delete, exercise and goal CRUD, and a **two-browser WebSocket test**. Desktop and phone-sized screens | 7 tests ✔ |
| UAT | Manual scripts | below | Acceptance by representative users | see table |
| Static analysis | ESLint + `scripts/metrics.js` + `npm audit` | CI job | Lint errors/warnings, cyclomatic complexity (max 12 server, 22 React), max depth, function length, LOC, comment ratio, coverage, dependency vulnerabilities | 0 errors, 0 warnings |

The integration tests use `MONGO_URI_TEST` when it is set (the CI MongoDB service container). Otherwise they start an in-memory MongoDB, and each run uses its own isolated database.

## Coverage (API)

| Metric | % |
|---|---|
| Statements | 92.3 |
| Branches | 76.8 |
| Functions | 96.5 |
| Lines | 94.6 |

The frontend pages are covered mainly by the system tests. The frontend Mocha suite focuses on logic and reusable components.

## Static code metrics (API, `npm run metrics`)

| Metric | Value |
|---|---|
| Source files | 20 |
| Lines of code (excluding comments and blank lines) | ~1,030 |
| ESLint errors / warnings | 0 / 0 |
| Complexity hotspots (> 12) | 0, after refactoring `/stats/summary` into helper functions |

## User acceptance testing (UAT)

Ask 3–5 gym users to complete each script without help, then record pass/fail and comments.

| ID | User story | Steps | Expected result | Result |
|---|---|---|---|---|
| UAT-01 | As a new member I can create an account | Open the app → Create account → fill in the form | You land on the dashboard with a personal greeting | |
| UAT-02 | As a member I can log a workout | New workout → choose a template → add 2 exercises → edit sets → Finish | A toast confirms the save, the workout appears in History and the volume is correct | |
| UAT-03 | I can correct a mistake | History → open a workout → Edit → change weight → Save | The updated values and volume are shown | |
| UAT-04 | I can remove a workout | History → open → Delete → Confirm | The workout disappears | |
| UAT-05 | I can add a custom exercise | Exercises → New exercise → save | The card appears, and other logged-in members see it without refreshing | |
| UAT-06 | I can set a goal and see progress | Goals → New goal → log a heavier set | The ring shows progress, and the goal moves to “Achieved” with confetti | |
| UAT-07 | I can see my progress | Progress → choose an exercise → switch metric | The line chart and the change % update | |
| UAT-08 | I feel part of a community | Two members online → one logs a workout | The other sees the live feed item and toast, and the leaderboard updates | |
| UAT-09 | I can use it on my phone | Open on a mobile browser | The bottom navigation works and all pages are readable | |
| UAT-10 | My data is private | Log in as member B | Member A's workouts and goals are not visible | |

Satisfaction questionnaire (1–5): ease of logging a workout, clarity of the dashboard, usefulness of the live features, look and feel.
