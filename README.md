# API Sentinel

API Sentinel is a full-stack API uptime monitor. Register an account, add
HTTP/HTTPS endpoints, and watch their health, response time, and incident
history from a single dashboard.

## Features

- Registration and sign-in with BCrypt password hashing and JWT authentication
- Personal monitor management: create, edit, pause/resume, and delete monitors
- Scheduled health checks for active monitors at a configurable interval
- Response-time history and charts per monitor (up to 200 recent checks)
- Optional per-monitor latency budget (`alertResponseTimeMs`); checks slower
  than the budget are flagged as alerts without being counted as outages
- Uptime heatmap plus P95/P99 latency percentiles on the endpoint detail and
  analytics pages
- Incidents open automatically when a monitor goes down and resolve when it
  recovers
- Paused monitors close any open incident instead of leaving it open forever
- Per-user isolation: users can only read or change their own data
- PostgreSQL persistence with Flyway migrations
- Local development profile with a configurable H2 or PostgreSQL datasource

## Technology stack

| Layer | Technology |
| --- | --- |
| Backend | Java 17, Spring Boot 4, Spring Security, Spring Data JPA |
| Authentication | JWT (HS256) and BCrypt |
| Database | PostgreSQL in production, H2 locally, Flyway migrations |
| Frontend | React 19, Vite, Axios, Recharts |

## Architecture

```text
React frontend  ->  Spring Boot REST API  ->  PostgreSQL / H2
                          |
                          +-> scheduler -> HTTP health checks
                          +-> incident engine
```

The scheduler periodically finds active monitors whose interval has elapsed,
performs the HTTP check, stores the result, and opens or resolves an incident
based on the result.

## Run locally

### Prerequisites

- Java 17 or newer
- Node.js 20 or newer

### 1. Start the backend

```powershell
.\mvnw.cmd -Plocal spring-boot:run "-Dspring-boot.run.profiles=local"
```

The `local` profile uses the datasource configured in
`src/main/resources/application-local.properties`. This checkout points at the
Neon development database; see [LOCAL_SETUP.md](LOCAL_SETUP.md) for the H2
alternative. No database installation is required, and the API starts at
`http://localhost:8080`.

### 2. Start the frontend

```powershell
cd frontend
npm install
npm run dev
```

Open the Vite URL shown in the terminal, normally `http://localhost:5173`.

See [LOCAL_SETUP.md](LOCAL_SETUP.md) for local troubleshooting and reset steps.

## Production configuration

Copy `.env.example` into your secret manager or runtime environment. Never
commit real credentials.

```text
DATABASE_URL=jdbc:postgresql://<host>:5432/<database>?sslmode=require
DATABASE_USERNAME=<database-user>
DATABASE_PASSWORD=<database-password>
JWT_SECRET=<random-secret-at-least-32-characters>
JWT_EXPIRATION_MS=3600000
CORS_ALLOWED_ORIGINS=https://your-frontend.example.com
MONITORING_ALLOW_PRIVATE_TARGETS=false
MONITORING_REQUEST_TIMEOUT_MS=5000
```

Start the production profile (Flyway validates and applies migrations):

```powershell
.\mvnw.cmd spring-boot:run
```

### Frontend API URL

The Vite app calls `http://localhost:8080/api/v1` by default. For another API
origin, create `frontend/.env.local`:

```text
VITE_API_BASE_URL=https://api.example.com/api/v1
```

Remember to add the frontend origin to `CORS_ALLOWED_ORIGINS`.

## API overview

All endpoints except registration, login, and health require:

```text
Authorization: Bearer <JWT_TOKEN>
```

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/api/v1/auth/register` | Create an account (`201`) |
| POST | `/api/v1/auth/login` | Get a JWT token |
| GET | `/api/v1/health` | Lightweight application ping |
| GET | `/api/v1/dashboard/summary` | Dashboard totals |
| GET | `/api/v1/dashboard/overview` | Dashboard totals, latest status per monitor, and recent incidents in one response |
| GET, POST | `/api/v1/monitors` | List or create monitors |
| GET, PUT, DELETE | `/api/v1/monitors/{id}` | Read, update, or delete a monitor |
| GET | `/api/v1/monitors/{id}/health-checks?limit=50` | Recent health checks, newest first (`limit` 1–200) |
| GET | `/api/v1/incidents` | The signed-in user's incidents |
| GET | `/actuator/health` | Actuator health endpoint |

### Example: create a monitor

```json
{
  "name": "Example API",
  "url": "https://example.com/api/health",
  "checkIntervalSeconds": 60,
  "alertResponseTimeMs": 800
}
```

Validation rules: name 2–100 characters, URL must be public HTTP/HTTPS, the
interval must be between 30 and 86,400 seconds, and `alertResponseTimeMs` is
optional but must be between 1 and 600,000 ms when provided. Set
`MONITORING_ALLOW_PRIVATE_TARGETS=true` only in trusted local environments.

Checks store the `alerted` flag at the time they run, so editing a monitor's
latency budget never rewrites history.

## Tests and checks

```powershell
.\mvnw.cmd test
cd frontend
npm run lint
npm run build
```

The backend test suite covers authentication, validation, monitor CRUD, owner
isolation, and target validation.

## Manual demo checklist

1. Register a new user, then sign in and confirm the dashboard opens.
2. Add a valid public endpoint; it should appear under **Endpoints**.
3. Wait for the interval and confirm an **UP** result and response time appear
   on the endpoint detail page.
4. Give the endpoint a latency budget below its normal response time and confirm
   later checks show an amber **alert** while still counting as up.
5. Open **Analytics** and confirm the P95/P99 figures and the uptime heatmap.
6. Add an unreachable endpoint, confirm it becomes **DOWN**, and verify an open
   incident is created.
7. Restore the endpoint; the next check should resolve the incident.
8. Edit a monitor's name, URL, interval, and alert budget; pause it and confirm
   its state persists after refresh.
9. Delete a monitor; its health checks and incidents should disappear too.
10. Create a second account and verify it cannot access the first user's records.
11. Submit blank names, non-HTTP URLs, an interval below 30 seconds, and an
    alert budget of 0; verify clear validation errors.
12. Sign out and confirm protected pages are unavailable until signing in again.

## Security notes

- Keep database credentials and `JWT_SECRET` in environment variables or a
  secret manager.
- Use a random secret of at least 32 characters and rotate it if exposed.
- Keep `MONITORING_ALLOW_PRIVATE_TARGETS=false` in deployed environments.
- Private, loopback, link-local, documentation, and reserved target addresses
  are rejected before a monitor is saved and again before every check.
- Redirects are not followed during health checks, which prevents redirect-based
  SSRF attempts.

## Suggested screenshots

1. Sign-in / registration page
2. Dashboard with summary metric cards, endpoint health table, and recent incidents
3. Endpoint registry with the alert-budget column
4. Endpoint detail: 4 metric cards, combined status/duration chart, uptime heatmap
5. Analytics with P95/P99 percentiles
6. Incident history showing open and resolved incidents
7. Flyway migration or database schema overview
