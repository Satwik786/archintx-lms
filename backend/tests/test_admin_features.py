def _learn(client, student_h, course, right=True):
    client.post(f"/api/courses/{course['id']}/enroll", headers=student_h)
    client.post(f"/api/lessons/{course['lessons'][0]}/complete", headers=student_h)
    q1, q2, q3 = course["questions"]
    answers = [{"question_id": q1, "selected_index": 1 if right else 0}, {"question_id": q2, "selected_index": 0 if right else 1},
               {"question_id": q3, "selected_index": 0 if right else 1}]
    return client.post(f"/api/assessments/{course['quiz']}/submit", headers=student_h, json={"answers": answers}).json()


def test_student_activity(client, admin_h, student_h, course):
    _learn(client, student_h, course)
    sid = client.get("/api/auth/me", headers=student_h).json()["id"]
    a = client.get(f"/api/admin/users/{sid}/activity", headers=admin_h).json()
    assert a["user"]["email"] == "stu@test.com" and a["enrolled_courses"] == 1
    assert a["lessons_completed"] == 1 and a["quizzes_taken"] == 1 and a["average_score"] == 100.0
    assert a["courses"][0]["percent"] == 50 and a["results"][0]["passed"] is True
    assert client.get("/api/admin/users/9999/activity", headers=admin_h).status_code == 404
    assert client.get(f"/api/admin/users/{sid}/activity", headers=student_h).status_code == 403


def test_course_report(client, admin_h, student_h, course):
    _learn(client, student_h, course, right=False)  # all wrong -> 0%
    r = client.get(f"/api/admin/courses/{course['id']}/report", headers=admin_h).json()
    assert r["enrollments"] == 1 and r["total_lessons"] == 2
    assert r["average_progress"] == 50 and r["completion_rate"] == 0
    assert [l["percent"] for l in r["lessons"]] == [100, 0]
    quiz = r["quizzes"][0]
    assert quiz["attempts"] == 1 and quiz["average_percentage"] == 0.0 and quiz["pass_rate"] == 0.0
    assert all(q["correct_percent"] == 0.0 for q in quiz["questions"])
    assert r["learners"][0]["email"] == "stu@test.com" and r["learners"][0]["best_quiz_average"] == 0.0
    # finishing every lesson counts as completion
    client.post(f"/api/lessons/{course['lessons'][1]}/complete", headers=student_h)
    assert client.get(f"/api/admin/courses/{course['id']}/report", headers=admin_h).json()["completion_rate"] == 100
    assert client.get(f"/api/admin/courses/{course['id']}/report", headers=student_h).status_code == 403


def test_report_with_no_learners(client, admin_h, course):
    r = client.get(f"/api/admin/courses/{course['id']}/report", headers=admin_h).json()
    assert r["enrollments"] == 0 and r["average_progress"] == 0 and r["quizzes"][0]["pass_rate"] is None


def test_reorder_modules_lessons_questions(client, admin_h, course):
    cid = course["id"]
    m2 = client.post(f"/api/admin/courses/{cid}/modules", headers=admin_h, json={"title": "Mod 2"}).json()
    mods = lambda: [m["title"] for m in client.get(f"/api/admin/courses/{cid}", headers=admin_h).json()["modules"]]
    assert mods() == ["Mod 1", "Mod 2"]
    client.post(f"/api/admin/modules/{m2['id']}/move", headers=admin_h, json={"direction": "up"})
    assert mods() == ["Mod 2", "Mod 1"]
    client.post(f"/api/admin/modules/{m2['id']}/move", headers=admin_h, json={"direction": "up"})  # already first: no-op
    assert mods() == ["Mod 2", "Mod 1"]

    l1, l2 = course["lessons"]
    client.post(f"/api/admin/lessons/{l1}/move", headers=admin_h, json={"direction": "down"})
    lessons = [l["title"] for m in client.get(f"/api/admin/courses/{cid}", headers=admin_h).json()["modules"] for l in m["lessons"]]
    assert lessons == ["L2", "L1"]

    q1 = course["questions"][0]
    client.post(f"/api/admin/questions/{q1}/move", headers=admin_h, json={"direction": "down"})
    qs = client.get(f"/api/admin/assessments/{course['quiz']}", headers=admin_h).json()["questions"]
    assert [q["question_text"] for q in qs][:2] == ["Q two?", "Q one?"]
    assert client.post(f"/api/admin/lessons/{l1}/move", headers=admin_h, json={"direction": "sideways"}).status_code == 422


def test_login_is_rate_limited(client, student_h):
    for _ in range(5):
        assert client.post("/api/auth/login", json={"email": "stu@test.com", "password": "bad"}).status_code == 401
    r = client.post("/api/auth/login", json={"email": "stu@test.com", "password": "Student1pass"})
    assert r.status_code == 429 and r.json()["error"]["code"] == "too_many_attempts"
    # another account is unaffected
    assert client.post("/api/auth/login", json={"email": "admin@test.com", "password": "Admin123"}).status_code == 200


def test_successful_login_resets_failures(client, student_h):
    for _ in range(4):
        client.post("/api/auth/login", json={"email": "stu@test.com", "password": "bad"})
    assert client.post("/api/auth/login", json={"email": "stu@test.com", "password": "Student1pass"}).status_code == 200
    for _ in range(4):
        assert client.post("/api/auth/login", json={"email": "stu@test.com", "password": "bad"}).status_code == 401
