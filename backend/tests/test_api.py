# ---------- auth ----------
def test_register_login_me(client):
    r = client.post("/api/auth/register", json={"name": "Ann Lee", "email": "Ann@Test.com", "password": "Passw0rdx"})
    assert r.status_code == 201 and r.json()["user"]["role"] == "student"
    assert r.json()["user"]["email"] == "ann@test.com"
    tok = client.post("/api/auth/login", json={"email": "ann@test.com", "password": "Passw0rdx"}).json()["access_token"]
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {tok}"})
    assert me.status_code == 200 and me.json()["name"] == "Ann Lee"
    assert "password" not in me.text


def test_duplicate_email_and_bad_login(client, student_h):
    r = client.post("/api/auth/register", json={"name": "Dup", "email": "stu@test.com", "password": "Passw0rdx"})
    assert r.status_code == 409 and r.json()["error"]["code"] == "email_taken"
    r = client.post("/api/auth/login", json={"email": "stu@test.com", "password": "wrong"})
    assert r.status_code == 401 and r.json()["error"]["code"] == "invalid_credentials"


def test_validation_errors_are_field_level(client):
    r = client.post("/api/auth/register", json={"name": "A", "email": "nope", "password": "short"})
    assert r.status_code == 422
    fields = r.json()["error"]["fields"]
    assert {"name", "email", "password"} <= set(fields)


def test_protected_routes_need_token(client):
    r = client.get("/api/me/progress")
    assert r.status_code == 401 and r.json()["error"]["code"] == "unauthorized"
    assert client.get("/api/me/progress", headers={"Authorization": "Bearer garbage"}).status_code == 401


def test_password_is_hashed(client, db_session, student_h):
    from app.models import User
    u = db_session().query(User).filter_by(email="stu@test.com").one()
    assert u.password_hash.startswith("$2") and "Student1pass" not in u.password_hash


def test_change_password(client, student_h):
    bad = client.put("/api/auth/me", headers=student_h, json={"current_password": "nope", "new_password": "Brandnew123"})
    assert bad.status_code == 400
    ok = client.put("/api/auth/me", headers=student_h, json={"current_password": "Student1pass", "new_password": "Brandnew123"})
    assert ok.status_code == 200
    assert client.post("/api/auth/login", json={"email": "stu@test.com", "password": "Brandnew123"}).status_code == 200


# ---------- role-based access ----------
def test_student_cannot_use_admin_api(client, student_h):
    for method, url in [("get", "/api/admin/analytics"), ("get", "/api/admin/users"), ("post", "/api/admin/courses")]:
        r = getattr(client, method)(url, headers=student_h)
        assert r.status_code == 403, url
    assert client.get("/api/admin/analytics").status_code == 401


def test_draft_course_hidden_from_students(client, admin_h, student_h):
    c = client.post("/api/admin/courses", headers=admin_h, json={"title": "Secret draft"}).json()
    assert client.get("/api/courses", headers=student_h).json()["total"] == 0
    assert client.get(f"/api/courses/{c['id']}", headers=student_h).status_code == 404
    assert client.get(f"/api/courses/{c['id']}", headers=admin_h).status_code == 200
    assert client.post(f"/api/courses/{c['id']}/enroll", headers=student_h).status_code == 404


def test_admin_cannot_lock_self_out(client, admin_h):
    me = client.get("/api/auth/me", headers=admin_h).json()
    r = client.put(f"/api/admin/users/{me['id']}", headers=admin_h, json={"is_active": False})
    assert r.status_code == 400


def test_deactivated_user_cannot_sign_in(client, admin_h, student_h):
    sid = client.get("/api/auth/me", headers=student_h).json()["id"]
    assert client.put(f"/api/admin/users/{sid}", headers=admin_h, json={"is_active": False}).status_code == 200
    assert client.get("/api/auth/me", headers=student_h).status_code == 401
    assert client.post("/api/auth/login", json={"email": "stu@test.com", "password": "Student1pass"}).status_code == 403


# ---------- catalogue ----------
def test_catalogue_filter_sort_paginate(client, admin_h, student_h):
    for t, cat, lvl in [("Alpha SQL", "Data", "Beginner"), ("Beta Python", "Programming", "Beginner"), ("Gamma Rust", "Programming", "Advanced")]:
        client.post("/api/admin/courses", headers=admin_h, json={"title": t, "category": cat, "level": lvl, "status": "published"})
    r = client.get("/api/courses?page_size=2&sort=title", headers=student_h).json()
    assert r["total"] == 3 and r["pages"] == 2 and [i["title"] for i in r["items"]] == ["Alpha SQL", "Beta Python"]
    assert client.get("/api/courses?category=Programming", headers=student_h).json()["total"] == 2
    assert client.get("/api/courses?level=Advanced", headers=student_h).json()["items"][0]["title"] == "Gamma Rust"
    assert client.get("/api/courses?q=sql", headers=student_h).json()["total"] == 1
    assert client.get("/api/courses?page=0", headers=student_h).status_code == 422


# ---------- student journey ----------
def test_full_student_journey(client, student_h, course):
    cid, (l1, l2), quiz, qs = course["id"], course["lessons"], course["quiz"], course["questions"]

    # must enroll before seeing content
    assert client.get(f"/api/lessons/{l1}", headers=student_h).status_code == 403
    assert client.get(f"/api/assessments/{quiz}", headers=student_h).status_code == 403
    assert client.post(f"/api/courses/{cid}/enroll", headers=student_h).status_code == 201
    assert client.post(f"/api/courses/{cid}/enroll", headers=student_h).status_code == 409

    detail = client.get(f"/api/courses/{cid}", headers=student_h).json()
    assert detail["enrolled"] and detail["total_lessons"] == 2 and detail["progress_percent"] == 0

    lesson = client.get(f"/api/lessons/{l1}", headers=student_h).json()
    assert lesson["next_lesson_id"] == l2 and lesson["prev_lesson_id"] is None and not lesson["completed"]

    r = client.post(f"/api/lessons/{l1}/complete", headers=student_h).json()
    assert r["course_percent"] == 50
    assert client.post(f"/api/lessons/{l1}/complete", headers=student_h).json()["course_percent"] == 50  # idempotent

    # quiz: correct answers hidden before submit
    q = client.get(f"/api/assessments/{quiz}", headers=student_h).json()
    assert q["total_marks"] == 4 and "correct_index" not in q["questions"][0]

    # answer Q1 right (2 marks) + Q2 wrong, leave true/false blank -> 2/4 = 50% -> passes at 50
    body = {"answers": [{"question_id": qs[0], "selected_index": 1}, {"question_id": qs[1], "selected_index": 1}, {"question_id": qs[2], "selected_index": None}]}
    res = client.post(f"/api/assessments/{quiz}/submit", headers=student_h, json=body)
    assert res.status_code == 201
    out = res.json()
    assert (out["score"], out["total_marks"], out["percentage"], out["passed"]) == (2, 4, 50.0, True)
    assert [x["is_correct"] for x in out["review"]] == [True, False, False]
    assert client.get(f"/api/submissions/{out['submission_id']}", headers=student_h).json()["score"] == 2

    prog = client.get("/api/me/progress", headers=student_h).json()
    assert prog["enrolled_courses"] == 1 and prog["completed_lessons"] == 1 and prog["overall_percent"] == 50
    assert prog["quizzes_taken"] == 1 and prog["average_score"] == 50.0
    assert prog["courses"][0]["next_lesson_id"] == l2 and prog["upcoming"] == []
    assert len(client.get("/api/me/results", headers=student_h).json()) == 1


def test_submit_rejects_foreign_question(client, student_h, course):
    client.post(f"/api/courses/{course['id']}/enroll", headers=student_h)
    r = client.post(f"/api/assessments/{course['quiz']}/submit", headers=student_h, json={"answers": [{"question_id": 99999, "selected_index": 0}]})
    assert r.status_code == 422
    r = client.post(f"/api/assessments/{course['quiz']}/submit", headers=student_h, json={"answers": [{"question_id": course["questions"][1], "selected_index": 7}]})
    assert r.status_code == 422


def test_students_cannot_read_each_others_results(client, student_h, course):
    client.post(f"/api/courses/{course['id']}/enroll", headers=student_h)
    sid = client.post(f"/api/assessments/{course['quiz']}/submit", headers=student_h, json={"answers": []}).json()["submission_id"]
    other = client.post("/api/auth/register", json={"name": "Other One", "email": "o@test.com", "password": "Passw0rdx"}).json()["access_token"]
    assert client.get(f"/api/submissions/{sid}", headers={"Authorization": f"Bearer {other}"}).status_code == 404


# ---------- admin content management ----------
def test_admin_content_crud_and_cascade(client, admin_h, course):
    cid = course["id"]
    assert client.put(f"/api/admin/courses/{cid}", headers=admin_h, json={"title": "Renamed", "status": "published"}).json()["title"] == "Renamed"
    # validation: video lesson needs url
    m = client.get(f"/api/admin/courses/{cid}", headers=admin_h).json()["modules"][0]["id"]
    bad = client.post(f"/api/admin/modules/{m}/lessons", headers=admin_h, json={"title": "Vid", "content_type": "video"})
    assert bad.status_code == 422
    # question edits recompute total marks
    a = client.get(f"/api/admin/assessments/{course['quiz']}", headers=admin_h).json()
    assert a["total_marks"] == 4
    client.delete(f"/api/admin/questions/{course['questions'][0]}", headers=admin_h)
    assert client.get(f"/api/admin/assessments/{course['quiz']}", headers=admin_h).json()["total_marks"] == 2
    # invalid question
    r = client.post(f"/api/admin/assessments/{course['quiz']}/questions", headers=admin_h, json={"question_text": "Bad?", "options": ["only"], "correct_index": 0})
    assert r.status_code == 422
    # deleting course cascades
    assert client.delete(f"/api/admin/courses/{cid}", headers=admin_h).status_code == 204
    assert client.get(f"/api/admin/assessments/{course['quiz']}", headers=admin_h).status_code == 404


def test_cannot_publish_empty_quiz(client, admin_h, course):
    a = client.post(f"/api/admin/courses/{course['id']}/assessments", headers=admin_h, json={"title": "Empty"}).json()
    r = client.put(f"/api/admin/assessments/{a['id']}", headers=admin_h, json={"title": "Empty", "is_published": True})
    assert r.status_code == 422


def test_admin_analytics_and_enrollments(client, admin_h, student_h, course):
    sid = client.get("/api/auth/me", headers=student_h).json()["id"]
    assert client.post("/api/admin/enrollments", headers=admin_h, json={"user_id": sid, "course_id": course["id"]}).status_code == 201
    assert client.post("/api/admin/enrollments", headers=admin_h, json={"user_id": sid, "course_id": course["id"]}).status_code == 409
    client.post(f"/api/lessons/{course['lessons'][0]}/complete", headers=student_h)
    a = client.get("/api/admin/analytics", headers=admin_h).json()
    assert a["published_courses"] == 1 and a["total_enrollments"] == 1 and a["lessons_completed"] == 1
    assert a["top_courses"][0]["completion_percent"] == 50
    enr = client.get("/api/admin/enrollments", headers=admin_h).json()
    assert enr["total"] == 1 and enr["items"][0]["user_email"] == "stu@test.com"
    assert client.delete(f"/api/admin/enrollments/{enr['items'][0]['id']}", headers=admin_h).status_code == 204
    users = client.get("/api/admin/users?role=student", headers=admin_h).json()
    assert users["total"] == 1
