# Test results

Python 3.12, Node 22, PostgreSQL 16.

| Suite | Command | Result |
|---|---|---|
| Backend API + business logic | `cd backend && pytest -q` | **23 passed** |
| Frontend (Vitest + Testing Library) | `cd frontend && npm test` | **25 passed** |
| Live API journey (student + admin + security) | `python backend/scripts/api_smoke.py` | **30/30 steps passed** (`API_SMOKE_RESULTS.txt`) |

## Backend (23)
Registration, login and profile; duplicate email; field-level validation errors; token enforcement; bcrypt hashing; password change; role-based access (student vs admin); draft-course visibility; self-lockout protection; deactivated accounts; catalogue filter/sort/pagination; the full student journey (enroll, complete lessons, quiz grading, progress); invalid and foreign question rejection; result privacy between students; admin content CRUD with cascade deletes; quiz publish rules; analytics and enrollments; per-student activity; per-course report (completion, hardest questions); reordering modules, lessons and questions; login rate limiting and its reset.

## Frontend (25)
API client (token header, query params, validation errors, 401 session expiry, network failure); progress component and helpers; login validation, bad credentials, sign-in to the live dashboard, admin-route protection, session-expiry redirect; quiz journey (answers sent to the server, unanswered-question confirmation, not-enrolled error); admin editors (creating a quiz, lesson-form server errors, module reordering); admin student-activity and course-report pages including the empty state; a regression test for the popup-form focus bug (verified to fail when the old code is restored).

## PostgreSQL verification
Against PostgreSQL 16: migration up, down and up again; seed run three times (idempotent); login, catalogue search and popularity sort (GROUP BY), quiz submit, analytics, course report, student activity, reordering, and course delete with cascade all returned correct results.

## Responsive checks (headless Chromium)
1280px, 768px and 390px on student and admin screens; no page-level horizontal overflow on any admin screen at 768 or 390. A tablet-width admin header clipping bug was found and fixed. Screenshots are in `docs/screenshots/`.

## Not covered
Browser end-to-end suite (Playwright/Cypress); load testing; running the pytest suite itself on PostgreSQL (it uses SQLite; CI exercises PostgreSQL through migrations, seed and the live smoke test).
