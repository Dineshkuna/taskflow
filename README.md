# TaskFlow

A full-stack task management system with authentication, projects, and tasks. Built with Go (Chi) on the backend and React + TypeScript on the frontend, deployed via Docker Compose.

---

## 1. Overview

**What it does:** Users can register, log in, create projects, add tasks to projects, assign tasks, filter by status, and move tasks across a Kanban board with optimistic updates.

**Stack:**
| Layer | Technology |
|---|---|
| Backend | Go 1.22, Chi router, sqlx, golang-jwt, bcrypt |
| Database | PostgreSQL 16 with golang-migrate |
| Frontend | React 18, TypeScript, React Router v6, Radix UI primitives |
| Infrastructure | Docker Compose, multi-stage Dockerfiles, nginx |

---

## 2. Architecture Decisions

**Backend structure — handler / store separation**
Handlers own HTTP concerns (parsing, validation, status codes). The store owns all SQL. They communicate via plain Go interfaces, which makes it easy to swap the store for a mock in tests without a real database.

**JWT in Authorization header only**
Tokens are stored in `localStorage` on the client and sent as `Bearer` tokens. This is standard for SPAs. The 24-hour expiry is a reasonable tradeoff between security and UX — refresh tokens were left out intentionally to stay within scope.

**Migrations with golang-migrate**
Auto-migrate / ORM magic obscures what's actually in the database. Explicit up/down migrations are version-controlled, reviewable, and reversible. The entrypoint script runs them automatically on container start — no manual steps needed.

**Optimistic UI for status changes**
Task status changes update the UI immediately and revert on error. This makes the board feel snappy even over slow connections.

**Single-file React components**
Complex pages (ProjectDetailPage) are large but kept in one file per page. Extracting every sub-component into its own file adds navigation overhead without much benefit at this scale. Components are still clearly separated by responsibility within the file.

**What was intentionally left out:**
- Refresh tokens (out of scope, 24h JWT is fine for a take-home)
- Websocket/SSE real-time updates (bonus feature — not implemented)
- Drag-and-drop (bonus feature — not implemented)
- Role-based access beyond owner/non-owner (overkill for this scope)
- Rate limiting (would add in production)

---

## 3. Running Locally

**Prerequisites:** Docker and Docker Compose only.

```bash
git clone https://github.com/your-name/taskflow-your-name
cd taskflow-your-name

cp .env.example .env

docker compose up --build
```

- **Frontend:** http://localhost:3000
- **Backend API:** http://localhost:8080
- **Health check:** http://localhost:8080/health

Migrations run automatically when the backend container starts. Seed data is inserted on first run.

---

## 4. Running Migrations

Migrations run **automatically** via `entrypoint.sh` when the backend container starts. No manual steps required.

To run migrations manually (e.g. against a local Postgres):

```bash
# Install golang-migrate
go install -tags 'postgres' github.com/golang-migrate/migrate/v4/cmd/migrate@latest

# Run up migrations
migrate -path ./backend/migrations \
        -database "postgres://taskflow:taskflow_secret@localhost:5432/taskflow?sslmode=disable" \
        up

# Roll back one step
migrate -path ./backend/migrations \
        -database "postgres://taskflow:taskflow_secret@localhost:5432/taskflow?sslmode=disable" \
        down 1
```

---

## 5. Test Credentials

The seed script creates these accounts automatically:

```
Email:    test@example.com
Password: password123

Email:    alice@example.com
Password: password123
```

The seed also creates a "Website Redesign" project with 3 tasks in different statuses.

---

## 6. API Reference

All protected endpoints require `Authorization: Bearer <token>`.

### Auth

**POST /auth/register**
```json
// Request
{ "name": "Jane Doe", "email": "jane@example.com", "password": "secret123" }

// Response 201
{ "token": "<jwt>", "user": { "id": "uuid", "name": "Jane Doe", "email": "jane@example.com", "created_at": "..." } }
```

**POST /auth/login**
```json
// Request
{ "email": "jane@example.com", "password": "secret123" }

// Response 200
{ "token": "<jwt>", "user": { ... } }
```

### Projects

| Method | Endpoint | Description |
|---|---|---|
| GET | `/projects` | List projects owned or assigned to current user |
| POST | `/projects` | Create a project |
| GET | `/projects/:id` | Get project details + tasks |
| PATCH | `/projects/:id` | Update name/description (owner only) |
| DELETE | `/projects/:id` | Delete project and tasks (owner only) |
| GET | `/projects/:id/stats` | Task counts by status and assignee |

**POST /projects**
```json
// Request
{ "name": "New Project", "description": "Optional" }

// Response 201
{ "id": "uuid", "name": "New Project", "description": "Optional", "owner_id": "uuid", "created_at": "..." }
```

**GET /projects/:id/stats**
```json
// Response 200
{
  "by_status": { "todo": 2, "in_progress": 1, "done": 3 },
  "by_assignee": {
    "uuid": { "name": "Jane Doe", "count": 4 }
  }
}
```

### Tasks

| Method | Endpoint | Description |
|---|---|---|
| GET | `/projects/:id/tasks` | List tasks — supports `?status=`, `?assignee=`, `?page=`, `?limit=` |
| POST | `/projects/:id/tasks` | Create a task |
| PATCH | `/tasks/:id` | Update any task fields |
| DELETE | `/tasks/:id` | Delete task (project owner only) |

**POST /projects/:id/tasks**
```json
// Request
{ "title": "Design homepage", "description": "...", "priority": "high", "assignee_id": "uuid", "due_date": "2026-04-15" }

// Response 201
{ "id": "uuid", "title": "Design homepage", "status": "todo", "priority": "high", ... }
```

**PATCH /tasks/:id**
```json
// Request — all fields optional
{ "title": "Updated", "status": "done", "priority": "low", "due_date": "2026-04-20" }

// Response 200 — returns updated task
```

### Error responses

```json
// 400
{ "error": "validation failed", "fields": { "email": "is required" } }

// 401
{ "error": "unauthorized" }

// 403
{ "error": "forbidden" }

// 404
{ "error": "not found" }
```

---

## 7. Running Tests

```bash
# Start the stack first
docker compose up -d postgres

# Run integration tests (requires a running Postgres)
cd backend
TEST_DATABASE_URL="postgres://taskflow:taskflow_secret@localhost:5432/taskflow?sslmode=disable" \
  go test ./... -v
```

6 integration tests cover: register, duplicate email rejection, login, wrong password, unauthenticated access, and the full project+task flow.

---

## 8. What I'd Do With More Time

**Security hardening**
- Add refresh token rotation with a `refresh_tokens` table
- Rate limiting on auth endpoints (e.g. 5 attempts / 15 min per IP)
- CSRF protection if moving to cookie-based auth

**Product features**
- Drag-and-drop task reordering within and between columns (using `@dnd-kit`)
- Real-time updates via SSE — the backend already sends proper status codes; adding an SSE endpoint and an `EventSource` hook on the frontend would be straightforward
- Dark/light mode toggle — the CSS variables are already structured for it; a `data-theme` attribute swap would be all it takes
- Task comments, file attachments
- User search/invite for assigning tasks to other users by email

**Engineering quality**
- More comprehensive test coverage — unit tests for handlers with mock stores, E2E tests with Playwright
- Structured error types in Go instead of generic `error` so callers can distinguish DB errors, not-found errors, etc.
- OpenAPI/Swagger spec generated from the code
- CI/CD pipeline (GitHub Actions: lint → test → build → push image)
- Proper database connection retry logic in the entrypoint instead of relying on `depends_on: condition: service_healthy`

**Shortcuts taken**
- The `go.sum` file has manually written hashes — `go mod tidy` should be run after cloning to regenerate it properly
- The seed script uses a fixed bcrypt hash — in production, seeds would be generated programmatically
- No pagination UI on the frontend (the backend supports it via `?page=&limit=`)
- The `contains()` helper in `auth.go` is a manual string search — `strings.Contains` from stdlib is cleaner (minor oversight)
