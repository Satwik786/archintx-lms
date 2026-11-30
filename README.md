# ArchintX LearnX: Integrated Learning Management Portal

Full-stack LMS: students register, enroll, read lessons, take quizzes and track progress; admins manage content and users, review each student's activity, and read per-course reports.

**Stack:** React 18 + Vite + Tailwind 4 · FastAPI · SQLAlchemy 2 + Alembic · PostgreSQL (SQLite for quick local dev) · JWT + bcrypt · Pytest + Vitest

![Student dashboard](docs/screenshots/student-dashboard.png)

## Quick start (local, ~2 minutes)

Requires Python 3.12+ and Node 20+.

```bash
# 1. Backend (http://localhost:8000, Swagger at /docs)
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env            # edit SECRET_KEY
alembic upgrade head            # create schema
python -m app.seed              # demo data (idempotent)
uvicorn app.main:app --reload

# 2. Frontend (http://localhost:5173, proxies /api to :8000)
cd frontend
npm install
npm run dev
```

### Local Development Demo Credentials

These accounts are created by the local seed script for development and testing. They are not deployed demo credentials.

| Role | Email | Password |
|---|---|---|
| Student | student@archintx.com | Student@123 |
| Admin | admin@archintx.com | Admin@123 |

### With PostgreSQL / Docker

```bash
echo "SECRET_KEY=$(python -c 'import secrets;print(secrets.token_urlsafe(48))')" > .env
docker compose up --build        # app: http://localhost:8080  API docs: http://localhost:8000/docs
```
To run the backend against your own Postgres, set `DATABASE_URL=postgresql+psycopg2://user:pass@host:5432/db` and run `alembic upgrade head`.

## Environment variables

| Variable | Where | Purpose |
|---|---|---|
| `DATABASE_URL` | backend | SQLAlchemy URL (SQLite default, Postgres/MySQL supported) |
| `SECRET_KEY` | backend | JWT signing key. **Required** (app refuses to start in production with the default) |
| `ENVIRONMENT` | backend | `development` or `production` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | backend | Token lifetime (default 60) |
| `CORS_ORIGINS` | backend | Comma-separated allowed origins |
| `SEED_*` | backend | Credentials used by `python -m app.seed` |
| `VITE_API_URL` | frontend build | API origin; leave empty when served behind the same-origin proxy |

## Database design

```mermaid
erDiagram
  roles ||--o{ users : has
  users ||--o{ enrollments : makes
  courses ||--o{ enrollments : receives
  courses ||--o{ modules : contains
  modules ||--o{ lessons : contains
  courses ||--o{ assessments : has
  assessments ||--o{ questions : has
  users ||--o{ submissions : submits
  assessments ||--o{ submissions : receives
  submissions ||--o{ answers : has
  questions ||--o{ answers : answered_by
  submissions ||--|| results : graded_as
  users ||--o{ lesson_progress : tracks
  lessons ||--o{ lesson_progress : tracked_in
```
Unique constraints: `users.email`, `roles.name`, `(user_id, course_id)` on enrollments, `(user_id, lesson_id)` on lesson_progress, `results.submission_id`. All foreign keys are indexed and use `ON DELETE CASCADE` where children cannot outlive parents. Schema lives in `backend/alembic/versions/0001_initial_schema.py` (the migration also inserts the two roles).

## API overview (full reference: `/docs` or `/redoc`)

| Area | Endpoints |
|---|---|
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET/PUT /api/auth/me` |
| Catalogue | `GET /api/courses` (search, category, level, sort, page), `GET /api/courses/{id}`, `POST/DELETE /api/courses/{id}/enroll`, `GET /api/me/courses` |
| Learning | `GET /api/lessons/{id}`, `POST /api/lessons/{id}/complete` |
| Quizzes | `GET /api/assessments/{id}`, `POST /api/assessments/{id}/submit`, `GET /api/submissions/{id}`, `GET /api/me/results` |
| Progress | `GET /api/me/progress` |
| Admin | `/api/admin/courses`, `/modules`, `/lessons`, `/assessments`, `/questions` (CRUD; `POST .../move` reorders) · `/users` and `/users/{id}/activity` · `/enrollments` · `/analytics` · `/courses/{id}/report` |

Errors are uniform: `{"error": {"code", "message", "fields"?}}`; validation errors map to field names so the UI can mark the exact input. Lists return `{items, total, page, page_size, pages}`.

## Security notes

- Passwords are hashed with bcrypt; they are never returned by any endpoint.
- Every admin route sits behind `require_admin` on the server; the UI guards are convenience only.
- Quiz grading happens on the server; correct answers are never sent before submission.
- Students can only read their own submissions; lesson and quiz content requires enrollment.
- The access token is kept in `sessionStorage` (cleared when the tab closes) and expires after 60 minutes. A 401 clears it and returns the user to sign-in with a "session expired" notice. Trade-off: `sessionStorage` is readable by injected scripts; an httpOnly-cookie + CSRF design is the stronger production option.
- Login is throttled to 5 failed attempts per email + IP per 15 minutes (in memory, per process; use a shared store such as Redis for several instances).
- Not included: email verification, email-based password reset, refresh tokens. Add them before a public launch.

## Tests

```bash
cd backend  && pytest -q                                    # 23 API / business-logic tests (in-memory SQLite)
cd frontend && npm test                                     # 25 tests: API client, auth, guards, quiz journey, admin editors, reports
python backend/scripts/api_smoke.py http://localhost:8000   # 30-step live student + admin journey against a running server
```
Results: [docs/TEST_RESULTS.md](docs/TEST_RESULTS.md) and [docs/API_SMOKE_RESULTS.txt](docs/API_SMOKE_RESULTS.txt). CI (`.github/workflows/ci.yml`) runs both suites, applies migrations on PostgreSQL, seeds, and runs the live smoke test. Import `docs/openapi.json` into Postman (File, Import) for a ready-made collection.

## Live Demo

The application is deployed on Render.

| Service | URL |
|---|---|
| Student & Admin Portal | https://archintx-web-wwr7.onrender.com |
| Backend API | https://archintx-api-wwr7.onrender.com |
| Swagger API Documentation | https://archintx-api-wwr7.onrender.com/docs |
| OpenAPI Specification | https://archintx-api-wwr7.onrender.com/openapi.json |

### Deployment Architecture

- **Frontend:** React + Vite, deployed as a Render static site.
- **Backend:** FastAPI, deployed as a Docker web service.
- **Database:** PostgreSQL, hosted on Render.
- **Authentication:** JWT-based authentication with role-based access control.

The frontend communicates with the backend through the deployed REST API.

**Note:** Render free-tier services may take some time to respond after periods of inactivity.

## More documentation

[docs/DESIGN.md](docs/DESIGN.md) (flows, wireframes) · [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md) · [docs/PRESENTATION_OUTLINE.md](docs/PRESENTATION_OUTLINE.md) · [docs/SUBMISSION_CHECKLIST.md](docs/SUBMISSION_CHECKLIST.md)

## Project structure

```
backend/app/    models.py schemas.py services.py security.py deps.py errors.py seed.py
backend/app/routers/   auth.py courses.py learning.py admin.py
backend/alembic/       migrations
backend/tests/         pytest suite
frontend/src/pages/    student screens;  pages/admin/  admin screens
frontend/src/components/  ui.jsx (reusable kit), Layouts.jsx (shells + route guards)
frontend/src/lib/      api.js (client), auth.jsx, useFetch.js
```
