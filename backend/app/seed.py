"""Idempotent seed data:  python -m app.seed"""
from sqlalchemy import select

from .config import settings
from .database import SessionLocal
from .models import utcnow, Assessment, Course, Enrollment, Lesson, LessonProgress, Module, Question, User
from .routers.auth import get_role
from .security import hash_password
from .services import recalc_total_marks

T = "text"

COURSES = [
    dict(title="Python Fundamentals", category="Programming", level="Beginner", status="published",
         description="Write your first programs: variables, control flow, functions and data structures, with practice after every module.",
         modules=[
             ("Getting started", [
                 ("What is Python?", T, 6, "Python is a general-purpose language known for readable syntax.\n\nYou can use it for automation, data analysis, web back ends and machine learning. In this course you will write small programs and run them with the python command or in a notebook.\n\nTry it: open a terminal, type python, and enter print('Hello, ArchintX')."),
                 ("Variables and types", T, 8, "A variable is a name bound to a value: age = 21, name = 'Asha', price = 9.99.\n\nThe core types are int, float, str and bool. Use type(x) to check a value's type, and int(), float(), str() to convert between them.\n\nPython is dynamically typed: the same name can later point to a different type, but it is clearer not to."),
                 ("Control flow", T, 10, "Use if / elif / else to branch, and for / while to repeat.\n\nfor i in range(3): print(i) prints 0, 1, 2.\n\nIndentation is part of the syntax: the indented block is the body of the statement above it."),
             ]),
             ("Functions and data", [
                 ("Defining functions", T, 9, "Functions group reusable logic. Define one with the def keyword:\n\ndef greet(name): return 'Hello ' + name\n\nParameters can have defaults, and a function without return gives back None."),
                 ("Lists and dictionaries", T, 12, "A list is an ordered, changeable sequence: nums = [1, 2, 3]. A dictionary maps keys to values: user = {'name': 'Asha'}.\n\nLoop with for item in nums, and read a key with user['name'] or user.get('name')."),
                 ("Further reading: the official tutorial", "link", 14, None, "https://docs.python.org/3/tutorial/introduction.html"),
             ]),
         ],
         quizzes=[
             ("Module 1 quiz: the basics", 60, [
                 ("Which keyword is used to define a function in Python?", ["function", "def", "define", "fun"], 1, 1),
                 ("What does type(3.14) return?", ["int", "str", "float", "bool"], 2, 1),
                 ("Which statement repeats a block while a condition is true?", ["if", "while", "def", "import"], 1, 1),
                 ("Python uses indentation to mark code blocks.", ["True", "False"], 0, 1, "true_false"),
                 ("What is the output of print(len([4, 5, 6]))?", ["2", "3", "4", "6"], 1, 2),
             ]),
         ], enrolled_done=4),
    dict(title="SQL for Beginners", category="Data", level="Beginner", status="published",
         description="Query relational databases with confidence: SELECT, filtering, joins and aggregation.",
         modules=[
             ("Querying data", [
                 ("Tables, rows and columns", T, 6, "A relational database stores data in tables. Each row is a record and each column an attribute.\n\nA primary key uniquely identifies a row; a foreign key points at a row in another table."),
                 ("SELECT and WHERE", T, 9, "SELECT name, email FROM users WHERE role = 'student' ORDER BY name;\n\nSELECT picks columns, FROM names the table, WHERE filters rows and ORDER BY sorts them. Use LIMIT to cap the result size."),
             ]),
             ("Combining data", [
                 ("Joins", T, 12, "A JOIN combines rows from two tables on matching keys.\n\nSELECT u.name, c.title FROM enrollments e JOIN users u ON u.id = e.user_id JOIN courses c ON c.id = e.course_id;\n\nINNER JOIN keeps matches only; LEFT JOIN keeps every row from the left table."),
                 ("GROUP BY and aggregates", T, 10, "Aggregates summarise many rows: COUNT, SUM, AVG, MIN, MAX.\n\nSELECT course_id, COUNT(*) FROM enrollments GROUP BY course_id;\n\nUse HAVING to filter groups after aggregation."),
             ]),
         ],
         quizzes=[
             ("SQL basics check", 60, [
                 ("Which clause filters rows?", ["ORDER BY", "WHERE", "GROUP BY", "LIMIT"], 1, 1),
                 ("Which JOIN keeps all rows from the left table?", ["INNER JOIN", "LEFT JOIN", "CROSS JOIN", "SELF JOIN"], 1, 1),
                 ("COUNT(*) is an aggregate function.", ["True", "False"], 0, 1, "true_false"),
             ]),
         ], enrolled_done=0),
    dict(title="Web Development Basics", category="Programming", level="Beginner", status="published",
         description="HTML, CSS and JavaScript from scratch, building toward a small responsive page.",
         modules=[
             ("The web platform", [
                 ("How the web works", T, 7, "A browser sends an HTTP request to a server, which replies with HTML, CSS and JavaScript.\n\nHTML gives structure, CSS gives presentation and JavaScript adds behaviour."),
                 ("HTML structure", T, 9, "Pages are made of elements such as <h1>, <p>, <a> and <img>.\n\nUse semantic elements like <nav>, <main> and <footer>: they help accessibility and search engines."),
                 ("Responsive CSS", T, 11, "Use relative units, flexbox or grid, and media queries such as @media (max-width: 640px) to adapt layouts to small screens.\n\nDesign mobile-first, then add rules for larger screens."),
             ]),
         ], quizzes=[], enrolled_done=0),
    dict(title="API Development", category="Backend", level="Intermediate", status="draft",
         description="Design and build REST APIs with FastAPI. (Draft: not yet visible to students.)",
         modules=[("REST principles", [("Resources and verbs", T, 8, "REST models your domain as resources addressed by URLs and manipulated with HTTP verbs: GET, POST, PUT, DELETE.")])],
         quizzes=[], enrolled_done=0),
]


def run() -> None:
    db = SessionLocal()
    try:
        admin_role, student_role = get_role(db, "admin"), get_role(db, "student")
        db.flush()
        users = {}
        for name, email, pw, role in [
            ("Platform Admin", settings.seed_admin_email, settings.seed_admin_password, admin_role),
            ("Asha Student", settings.seed_student_email, settings.seed_student_password, student_role),
        ]:
            u = db.scalar(select(User).where(User.email == email))
            if not u:
                u = User(name=name, email=email, password_hash=hash_password(pw), role_id=role.id)
                db.add(u)
            users[role.name] = u
        db.flush()

        for spec in COURSES:
            if db.scalar(select(Course.id).where(Course.title == spec["title"])):
                continue
            course = Course(title=spec["title"], description=spec["description"], category=spec["category"], level=spec["level"], status=spec["status"])
            db.add(course)
            db.flush()
            lessons = []
            for m_idx, (m_title, ls) in enumerate(spec["modules"], 1):
                m = Module(course_id=course.id, title=m_title, sequence=m_idx)
                db.add(m)
                db.flush()
                for l_idx, l in enumerate(ls, 1):
                    title, ctype, mins, text, *url = l
                    lesson = Lesson(module_id=m.id, title=title, content_type=ctype, duration_minutes=mins, content_text=text,
                                    content_url=url[0] if url else None, sequence=l_idx)
                    db.add(lesson)
                    lessons.append(lesson)
            db.flush()
            for title, pass_pct, qs in spec["quizzes"]:
                a = Assessment(course_id=course.id, title=title, pass_percentage=pass_pct, is_published=True)
                db.add(a)
                db.flush()
                for i, (text, opts, correct, marks, *kind) in enumerate(qs, 1):
                    db.add(Question(assessment_id=a.id, question_text=text, options=opts, correct_index=correct, marks=marks,
                                    question_type=kind[0] if kind else "single", sequence=i))
                db.flush()
                recalc_total_marks(db, a)
            if spec["status"] == "published" and spec["enrolled_done"]:
                db.add(Enrollment(user_id=users["student"].id, course_id=course.id))
                for lesson in lessons[: spec["enrolled_done"]]:
                    db.add(LessonProgress(user_id=users["student"].id, lesson_id=lesson.id, status="completed", completed_at=utcnow()))
        db.commit()
        print(f"Seeded. Admin: {settings.seed_admin_email}  Student: {settings.seed_student_email}")
    finally:
        db.close()


if __name__ == "__main__":
    run()
