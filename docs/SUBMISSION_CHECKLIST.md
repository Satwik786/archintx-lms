# Submission checklist (brief, sections 8 and 11)

| Requirement | Where / status |
|---|---|
| Not just static pages; core workflows use live APIs and the database | Done: every screen calls `/api/*`; the seed only provides starting data |
| No hardcoded course/quiz/student data | Done |
| Admin routes protected, permissions validated on the backend | Done: `require_admin` on every `/api/admin/*` route; tests assert 401/403 |
| Passwords hashed, no secrets in source | Done: bcrypt; `.env` is git-ignored; production refuses the default `SECRET_KEY` |
| Loading, empty, success and error states | Done on all screens |
| Local setup instructions + env examples | `README.md`, `backend/.env.example`, `frontend/.env.example` |
| Student journey + admin content journey tested | `backend/tests`, `frontend/src/test`, `backend/scripts/api_smoke.py` |
| Source code, schema, migrations, seed | `backend/alembic/versions`, `backend/app/seed.py` |
| API documentation | `/docs` (Swagger), `/redoc`, `docs/openapi.json` (import into Postman) |
| Test results | `docs/TEST_RESULTS.md`, `docs/API_SMOKE_RESULTS.txt` |
| Wireframes, user flows, ER diagram | `docs/DESIGN.md`, `README.md` |
| Final presentation, live walkthrough | `docs/PRESENTATION_OUTLINE.md`, `docs/DEMO_SCRIPT.md` |
| **GitHub repository** | **To do: create the repo and push** |
| **Deployed demo URL** | **To do: deploy (steps in README)** |
| **Swagger/Postman screenshots** | **To do: capture 3 to 5 screenshots from `/docs` once deployed** |
