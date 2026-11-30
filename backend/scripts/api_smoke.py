"""End-to-end API check against a RUNNING server (student journey + admin content journey).

    python scripts/api_smoke.py [http://localhost:8000]

Uses the seeded admin account and registers a throwaway student, so it is safe to re-run.
Exit code is non-zero if any step fails, so it can also gate a deployment.
"""
import os
import sys
import time

import httpx

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8000").rstrip("/") + "/api"
ADMIN = (os.getenv("SEED_ADMIN_EMAIL", "admin@archintx.com"), os.getenv("SEED_ADMIN_PASSWORD", "Admin@123"))
c = httpx.Client(base_url=BASE, timeout=20)
results: list[tuple[str, bool, str]] = []


def step(name, resp, expect, check=None):
    ok = resp.status_code == expect
    note = f"{resp.status_code}"
    if ok and check:
        try:
            ok = bool(check(resp.json()))
            note += "" if ok else " (unexpected body)"
        except Exception as e:  # noqa: BLE001
            ok, note = False, f"{resp.status_code} ({e})"
    elif not ok:
        note += f" (expected {expect}): {resp.text[:120]}"
    results.append((name, ok, note))
    return resp.json() if resp.headers.get("content-type", "").startswith("application/json") and resp.content else None


H = lambda t: {"Authorization": f"Bearer {t}"}
stamp = int(time.time())
email = f"smoke{stamp}@example.com"

# ---- admin content-management journey ----
step("health", c.get("/health"), 200, lambda j: j["status"] == "ok")
a = step("admin login", c.post("/auth/login", json={"email": ADMIN[0], "password": ADMIN[1]}), 200, lambda j: j["user"]["role"] == "admin")
ah = H(a["access_token"]) if a else {}
course = step("admin: create course", c.post("/admin/courses", headers=ah, json={"title": f"Smoke course {stamp}", "description": "api smoke", "category": "QA", "status": "published"}), 201)
cid = course["id"] if course else 0
mod = step("admin: add module", c.post(f"/admin/courses/{cid}/modules", headers=ah, json={"title": "Module A"}), 201)
l1 = step("admin: add lesson 1", c.post(f"/admin/modules/{mod['id']}/lessons", headers=ah, json={"title": "Lesson one", "content_text": "Hello"}), 201)
l2 = step("admin: add lesson 2", c.post(f"/admin/modules/{mod['id']}/lessons", headers=ah, json={"title": "Lesson two", "content_text": "World"}), 201)
step("admin: reorder lesson", c.post(f"/admin/lessons/{l2['id']}/move", headers=ah, json={"direction": "up"}), 200)
quiz = step("admin: create quiz", c.post(f"/admin/courses/{cid}/assessments", headers=ah, json={"title": "Smoke quiz", "pass_percentage": 50}), 201)
q1 = step("admin: add question", c.post(f"/admin/assessments/{quiz['id']}/questions", headers=ah, json={"question_text": "2 + 2 = ?", "options": ["3", "4", "5"], "correct_index": 1, "marks": 2}), 201)
q2 = step("admin: add true/false question", c.post(f"/admin/assessments/{quiz['id']}/questions", headers=ah, json={"question_text": "The sky is green", "question_type": "true_false", "correct_index": 1}), 201)
step("admin: publish quiz", c.put(f"/admin/assessments/{quiz['id']}", headers=ah, json={"title": "Smoke quiz", "pass_percentage": 50, "is_published": True}), 200)
step("validation error is field-level (422)", c.post("/admin/courses", headers=ah, json={"title": "x"}), 422, lambda j: "title" in j["error"]["fields"])

# ---- student journey ----
s = step("student: register", c.post("/auth/register", json={"name": "Smoke Student", "email": email, "password": "Smoke1234"}), 201, lambda j: j["user"]["role"] == "student")
sh = H(s["access_token"]) if s else {}
step("student: duplicate email rejected (409)", c.post("/auth/register", json={"name": "Smoke Student", "email": email, "password": "Smoke1234"}), 409)
step("student: browse catalogue", c.get("/courses", headers=sh, params={"q": "Smoke", "page_size": 5}), 200, lambda j: any(i["id"] == cid for i in j["items"]))
step("student: lesson blocked before enrolling (403)", c.get(f"/lessons/{l1['id']}", headers=sh), 403)
step("student: enroll", c.post(f"/courses/{cid}/enroll", headers=sh), 201)
step("student: read lesson", c.get(f"/lessons/{l1['id']}", headers=sh), 200, lambda j: j["content_text"] == "Hello")
step("student: complete lesson", c.post(f"/lessons/{l1['id']}/complete", headers=sh), 200, lambda j: j["course_percent"] == 50)
qz = step("student: open quiz (answers hidden)", c.get(f"/assessments/{quiz['id']}", headers=sh), 200, lambda j: "correct_index" not in j["questions"][0])
res = step("student: submit quiz", c.post(f"/assessments/{quiz['id']}/submit", headers=sh, json={"answers": [{"question_id": q1["id"], "selected_index": 1}, {"question_id": q2["id"], "selected_index": 1}]}), 201, lambda j: j["percentage"] == 100.0 and j["passed"])
step("student: view result", c.get(f"/submissions/{res['submission_id']}", headers=sh), 200)
step("student: progress", c.get("/me/progress", headers=sh), 200, lambda j: j["completed_lessons"] == 1 and j["quizzes_taken"] == 1)

# ---- security ----
step("no token -> 401", c.get("/me/progress"), 401)
step("student cannot reach admin API (403)", c.get("/admin/analytics", headers=sh), 403)
step("student cannot create course (403)", c.post("/admin/courses", headers=sh, json={"title": "Nope nope"}), 403)

# ---- admin reviews student activity ----
uid = s["user"]["id"]
step("admin: analytics", c.get("/admin/analytics", headers=ah), 200, lambda j: j["total_enrollments"] >= 1)
step("admin: student activity", c.get(f"/admin/users/{uid}/activity", headers=ah), 200, lambda j: j["quizzes_taken"] == 1)
step("admin: course report", c.get(f"/admin/courses/{cid}/report", headers=ah), 200, lambda j: j["enrollments"] == 1 and j["quizzes"][0]["attempts"] == 1)
step("admin: cleanup (delete course)", c.delete(f"/admin/courses/{cid}", headers=ah), 204)

w = max(len(n) for n, *_ in results)
for n, ok, note in results:
    print(f"{'PASS' if ok else 'FAIL'}  {n.ljust(w)}  {note}")
failed = [n for n, ok, _ in results if not ok]
print(f"\n{len(results) - len(failed)}/{len(results)} steps passed against {BASE}")
sys.exit(1 if failed else 0)
