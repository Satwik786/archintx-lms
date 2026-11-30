import os

os.environ["DATABASE_URL"] = "sqlite://"
os.environ["SECRET_KEY"] = "test-secret"

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.models import User
from app.routers.auth import get_role
from app.security import hash_password


@pytest.fixture()
def db_session():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    from sqlalchemy import event

    @event.listens_for(engine, "connect")
    def _pragma(conn, _):
        conn.execute("PRAGMA foreign_keys=ON")

    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    s = Session()
    admin_role, student_role = get_role(s, "admin"), get_role(s, "student")
    s.add(User(name="Admin", email="admin@test.com", password_hash=hash_password("Admin123"), role_id=admin_role.id))
    s.commit()
    yield Session
    s.close()


@pytest.fixture()
def client(db_session):
    def _get_db():
        db = db_session()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _get_db
    yield TestClient(app)
    app.dependency_overrides.clear()


def _auth(c, email, password):
    r = c.post("/api/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture()
def admin_h(client):
    return _auth(client, "admin@test.com", "Admin123")


@pytest.fixture()
def student_h(client):
    r = client.post("/api/auth/register", json={"name": "Stu Dent", "email": "stu@test.com", "password": "Student1pass"})
    assert r.status_code == 201
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture()
def course(client, admin_h):
    """Published course: 1 module, 2 lessons, 1 published quiz (3 questions, 4 marks)."""
    c = client.post("/api/admin/courses", headers=admin_h, json={"title": "Test Course", "description": "d", "status": "published"}).json()
    m = client.post(f"/api/admin/courses/{c['id']}/modules", headers=admin_h, json={"title": "Mod 1"}).json()
    l1 = client.post(f"/api/admin/modules/{m['id']}/lessons", headers=admin_h, json={"title": "L1", "content_text": "hello"}).json()
    l2 = client.post(f"/api/admin/modules/{m['id']}/lessons", headers=admin_h, json={"title": "L2", "content_text": "world"}).json()
    a = client.post(f"/api/admin/courses/{c['id']}/assessments", headers=admin_h, json={"title": "Quiz 1", "pass_percentage": 50}).json()
    qs = []
    for text, opts, correct, marks in [("Q one?", ["a", "b", "c"], 1, 2), ("Q two?", ["x", "y"], 0, 1)]:
        qs.append(client.post(f"/api/admin/assessments/{a['id']}/questions", headers=admin_h,
                              json={"question_text": text, "options": opts, "correct_index": correct, "marks": marks}).json()["id"])
    qs.append(client.post(f"/api/admin/assessments/{a['id']}/questions", headers=admin_h,
                          json={"question_text": "Sky is blue", "question_type": "true_false", "correct_index": 0, "marks": 1}).json()["id"])
    r = client.put(f"/api/admin/assessments/{a['id']}", headers=admin_h, json={"title": "Quiz 1", "pass_percentage": 50, "is_published": True})
    assert r.status_code == 200, r.text
    return dict(id=c["id"], lessons=[l1["id"], l2["id"]], quiz=a["id"], questions=qs)


@pytest.fixture(autouse=True)
def _reset_ratelimit():
    from app import ratelimit
    ratelimit.clear()
    yield
    ratelimit.clear()
