from typing import Literal

from fastapi import APIRouter, Depends, Query
from sqlalchemy import Integer, cast, func, or_, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import require_admin
from ..errors import AppError
from ..models import (Answer, Assessment, Course, Enrollment, Lesson, LessonProgress, Module,
                      Question, Result, Submission, User)
from ..schemas import (AdminEnrollIn, AdminUserUpdate, AnalyticsOut, AssessmentAdmin, AssessmentBrief,
                       AssessmentIn, CourseDetail, CourseIn, CourseItem, EnrollmentOut, LessonIn, ModuleIn,
                       MoveIn, Page, QuestionIn, UserOut, StudentActivity, CourseReport)
from ..services import (course_lessons, assessment_brief, course_detail, course_items, get_or_404, next_sequence,
                        paginate, recalc_total_marks)
from .auth import get_role
from .courses import course_query

router = APIRouter(prefix="/admin", tags=["Admin"], dependencies=[Depends(require_admin)])


# ---------------- courses ----------------
@router.get("/courses", response_model=Page[CourseItem], summary="List all courses (incl. drafts)")
def admin_courses(q: str | None = None, status: Literal["draft", "published"] | None = None,
                  sort: Literal["newest", "oldest", "title", "popular"] = "newest",
                  page: int = Query(1, ge=1), page_size: int = Query(10, ge=1, le=100), db: Session = Depends(get_db)):
    stmt = course_query(q, None, None, sort)
    if status:
        stmt = stmt.where(Course.status == status)
    courses, total, pages = paginate(db, stmt, page, page_size)
    return Page(items=course_items(db, courses), total=total, page=page, page_size=page_size, pages=pages)


@router.post("/courses", response_model=CourseDetail, status_code=201, summary="Create course (admin)")
def create_course(body: CourseIn, db: Session = Depends(get_db)):
    course = Course(**body.model_dump())
    db.add(course)
    db.commit()
    return course_detail(db, course, None, include_drafts=True)


@router.get("/courses/{course_id}", response_model=CourseDetail)
def admin_course(course_id: int, db: Session = Depends(get_db)):
    return course_detail(db, get_or_404(db, Course, course_id, "Course"), None, include_drafts=True)


@router.put("/courses/{course_id}", response_model=CourseDetail, summary="Update course (admin)")
def update_course(course_id: int, body: CourseIn, db: Session = Depends(get_db)):
    course = get_or_404(db, Course, course_id, "Course")
    for k, v in body.model_dump().items():
        setattr(course, k, v)
    db.commit()
    return course_detail(db, course, None, include_drafts=True)


@router.delete("/courses/{course_id}", status_code=204)
def delete_course(course_id: int, db: Session = Depends(get_db)):
    db.delete(get_or_404(db, Course, course_id, "Course"))
    db.commit()


# ---------------- modules ----------------
@router.post("/courses/{course_id}/modules", status_code=201)
def create_module(course_id: int, body: ModuleIn, db: Session = Depends(get_db)):
    get_or_404(db, Course, course_id, "Course")
    seq = body.sequence or next_sequence(db, Module.sequence, Module.course_id == course_id)
    m = Module(course_id=course_id, title=body.title, sequence=seq)
    db.add(m)
    db.commit()
    return {"id": m.id, "title": m.title, "sequence": m.sequence}


@router.put("/modules/{module_id}")
def update_module(module_id: int, body: ModuleIn, db: Session = Depends(get_db)):
    m = get_or_404(db, Module, module_id, "Module")
    m.title = body.title
    if body.sequence:
        m.sequence = body.sequence
    db.commit()
    return {"id": m.id, "title": m.title, "sequence": m.sequence}


@router.delete("/modules/{module_id}", status_code=204)
def delete_module(module_id: int, db: Session = Depends(get_db)):
    db.delete(get_or_404(db, Module, module_id, "Module"))
    db.commit()


# ---------------- lessons ----------------
@router.post("/modules/{module_id}/lessons", status_code=201)
def create_lesson(module_id: int, body: LessonIn, db: Session = Depends(get_db)):
    get_or_404(db, Module, module_id, "Module")
    data = body.model_dump(exclude={"sequence"})
    l = Lesson(module_id=module_id, sequence=body.sequence or next_sequence(db, Lesson.sequence, Lesson.module_id == module_id), **data)
    db.add(l)
    db.commit()
    return {"id": l.id}


@router.get("/lessons/{lesson_id}")
def admin_lesson(lesson_id: int, db: Session = Depends(get_db)):
    l = get_or_404(db, Lesson, lesson_id, "Lesson")
    return {c: getattr(l, c) for c in ("id", "module_id", "title", "content_type", "content_url", "content_text", "duration_minutes", "sequence")}


@router.put("/lessons/{lesson_id}")
def update_lesson(lesson_id: int, body: LessonIn, db: Session = Depends(get_db)):
    l = get_or_404(db, Lesson, lesson_id, "Lesson")
    for k, v in body.model_dump(exclude={"sequence"}).items():
        setattr(l, k, v)
    if body.sequence:
        l.sequence = body.sequence
    db.commit()
    return {"id": l.id}


@router.delete("/lessons/{lesson_id}", status_code=204)
def delete_lesson(lesson_id: int, db: Session = Depends(get_db)):
    db.delete(get_or_404(db, Lesson, lesson_id, "Lesson"))
    db.commit()


# ---------------- assessments & questions ----------------
def _admin_assessment(db: Session, a: Assessment) -> dict:
    return {**assessment_brief(db, a), "course_id": a.course_id,
            "questions": [dict(id=q.id, question_text=q.question_text, question_type=q.question_type, options=q.options,
                               marks=q.marks, correct_index=q.correct_index, sequence=q.sequence) for q in a.questions]}


@router.post("/courses/{course_id}/assessments", response_model=AssessmentBrief, status_code=201)
def create_assessment(course_id: int, body: AssessmentIn, db: Session = Depends(get_db)):
    get_or_404(db, Course, course_id, "Course")
    a = Assessment(course_id=course_id, **body.model_dump())
    db.add(a)
    db.commit()
    return assessment_brief(db, a)


@router.get("/assessments/{assessment_id}", response_model=AssessmentAdmin)
def admin_assessment(assessment_id: int, db: Session = Depends(get_db)):
    return _admin_assessment(db, get_or_404(db, Assessment, assessment_id, "Quiz"))


@router.put("/assessments/{assessment_id}", response_model=AssessmentBrief)
def update_assessment(assessment_id: int, body: AssessmentIn, db: Session = Depends(get_db)):
    a = get_or_404(db, Assessment, assessment_id, "Quiz")
    if body.is_published and not a.questions:
        raise AppError(422, "empty_quiz", "Add at least one question before publishing this quiz.")
    for k, v in body.model_dump().items():
        setattr(a, k, v)
    db.commit()
    return assessment_brief(db, a)


@router.delete("/assessments/{assessment_id}", status_code=204)
def delete_assessment(assessment_id: int, db: Session = Depends(get_db)):
    db.delete(get_or_404(db, Assessment, assessment_id, "Quiz"))
    db.commit()


@router.post("/assessments/{assessment_id}/questions", status_code=201)
def create_question(assessment_id: int, body: QuestionIn, db: Session = Depends(get_db)):
    a = get_or_404(db, Assessment, assessment_id, "Quiz")
    q = Question(assessment_id=a.id, question_text=body.question_text, question_type=body.question_type, options=body.options,
                 correct_index=body.correct_index, marks=body.marks,
                 sequence=body.sequence or next_sequence(db, Question.sequence, Question.assessment_id == a.id))
    db.add(q)
    db.flush()
    recalc_total_marks(db, a)
    db.commit()
    return {"id": q.id}


@router.put("/questions/{question_id}")
def update_question(question_id: int, body: QuestionIn, db: Session = Depends(get_db)):
    q = get_or_404(db, Question, question_id, "Question")
    q.question_text, q.question_type, q.options = body.question_text, body.question_type, body.options
    q.correct_index, q.marks = body.correct_index, body.marks
    if body.sequence:
        q.sequence = body.sequence
    db.flush()
    recalc_total_marks(db, q.assessment)
    db.commit()
    return {"id": q.id}


@router.delete("/questions/{question_id}", status_code=204)
def delete_question(question_id: int, db: Session = Depends(get_db)):
    q = get_or_404(db, Question, question_id, "Question")
    a = q.assessment
    db.delete(q)
    db.flush()
    db.refresh(a)
    recalc_total_marks(db, a)
    if not a.questions:
        a.is_published = False
    db.commit()


# ---------------- users ----------------
@router.get("/users", response_model=Page[UserOut])
def list_users(q: str | None = None, role: Literal["student", "admin"] | None = None,
               page: int = Query(1, ge=1), page_size: int = Query(10, ge=1, le=100), db: Session = Depends(get_db)):
    stmt = select(User).order_by(User.created_at.desc(), User.id.desc())
    if q:
        like = f"%{q.strip().lower()}%"
        stmt = stmt.where(or_(func.lower(User.name).like(like), func.lower(User.email).like(like)))
    if role:
        stmt = stmt.join(User.role_rel).where(User.role_rel.has(name=role))
    users, total, pages = paginate(db, stmt, page, page_size)
    return Page(items=users, total=total, page=page, page_size=page_size, pages=pages)


@router.put("/users/{user_id}", response_model=UserOut, summary="Change a user's name, role or active status")
def update_user(user_id: int, body: AdminUserUpdate, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    u = get_or_404(db, User, user_id, "User")
    if u.id == admin.id and (body.role == "student" or body.is_active is False):
        raise AppError(400, "self_lockout", "You cannot demote or deactivate your own account.")
    if body.name:
        u.name = body.name
    if body.role:
        u.role_id = get_role(db, body.role).id
        db.flush()
        db.refresh(u)
    if body.is_active is not None:
        u.is_active = body.is_active
    db.commit()
    return u


# ---------------- enrollments ----------------
@router.get("/enrollments", response_model=Page[EnrollmentOut])
def list_enrollments(course_id: int | None = None, user_id: int | None = None,
                     page: int = Query(1, ge=1), page_size: int = Query(10, ge=1, le=100), db: Session = Depends(get_db)):
    stmt = select(Enrollment).order_by(Enrollment.enrolled_at.desc(), Enrollment.id.desc())
    if course_id:
        stmt = stmt.where(Enrollment.course_id == course_id)
    if user_id:
        stmt = stmt.where(Enrollment.user_id == user_id)
    rows, total, pages = paginate(db, stmt, page, page_size)
    items = [dict(id=e.id, user_id=e.user_id, user_name=e.user.name, user_email=e.user.email, course_id=e.course_id,
                  course_title=e.course.title, enrolled_at=e.enrolled_at) for e in rows]
    return Page(items=items, total=total, page=page, page_size=page_size, pages=pages)


@router.post("/enrollments", status_code=201)
def admin_enroll(body: AdminEnrollIn, db: Session = Depends(get_db)):
    get_or_404(db, User, body.user_id, "User")
    get_or_404(db, Course, body.course_id, "Course")
    if db.scalar(select(Enrollment.id).where(Enrollment.user_id == body.user_id, Enrollment.course_id == body.course_id)):
        raise AppError(409, "already_enrolled", "This student is already enrolled in the course.")
    e = Enrollment(user_id=body.user_id, course_id=body.course_id)
    db.add(e)
    db.commit()
    return {"id": e.id}


@router.delete("/enrollments/{enrollment_id}", status_code=204)
def admin_unenroll(enrollment_id: int, db: Session = Depends(get_db)):
    db.delete(get_or_404(db, Enrollment, enrollment_id, "Enrollment"))
    db.commit()


# ---------------- analytics ----------------
@router.get("/analytics", response_model=AnalyticsOut, summary="Platform analytics")
def analytics(db: Session = Depends(get_db)):
    scalar = lambda stmt: db.scalar(stmt) or 0
    published = scalar(select(func.count(Course.id)).where(Course.status == "published"))
    drafts = scalar(select(func.count(Course.id)).where(Course.status == "draft"))
    students = select(User.id).join(User.role_rel).where(User.role_rel.has(name="student"), User.is_active.is_(True))
    n_results = scalar(select(func.count(Result.id)))
    avg = db.scalar(select(func.avg(Result.percentage)))
    passed = scalar(select(func.count(Result.id)).where(Result.passed.is_(True)))

    top = db.execute(select(Course.id, Course.title, func.count(Enrollment.id).label("n")).outerjoin(Enrollment, Enrollment.course_id == Course.id)
                     .where(Course.status == "published").group_by(Course.id, Course.title).order_by(func.count(Enrollment.id).desc(), Course.id).limit(5)).all()
    top_courses = []
    for cid, title, n in top:
        lessons = scalar(select(func.count(Lesson.id)).join(Module, Module.id == Lesson.module_id).where(Module.course_id == cid))
        done = scalar(select(func.count(LessonProgress.id)).join(Lesson, Lesson.id == LessonProgress.lesson_id)
                      .join(Module, Module.id == Lesson.module_id).join(Enrollment, (Enrollment.user_id == LessonProgress.user_id) & (Enrollment.course_id == Module.course_id))
                      .where(Module.course_id == cid, LessonProgress.status == "completed"))
        possible = lessons * n
        top_courses.append(dict(course_id=cid, title=title, enrollments=n, completion_percent=round(done / possible * 100) if possible else 0))

    recent = list(db.scalars(select(Course).order_by(Course.created_at.desc(), Course.id.desc()).limit(5)))
    signups = list(db.scalars(select(User).order_by(User.created_at.desc(), User.id.desc()).limit(5)))
    return AnalyticsOut(
        active_learners=scalar(select(func.count(func.distinct(Enrollment.user_id)))),
        total_users=scalar(select(func.count(User.id))), published_courses=published, draft_courses=drafts,
        total_enrollments=scalar(select(func.count(Enrollment.id))), quizzes_submitted=n_results,
        average_score=round(avg, 1) if avg is not None else None,
        pass_rate=round(passed / n_results * 100, 1) if n_results else None,
        lessons_completed=scalar(select(func.count(LessonProgress.id)).where(LessonProgress.status == "completed")),
        top_courses=top_courses, recent_courses=course_items(db, recent), recent_signups=signups)


# ---------------- ordering ----------------
def _move(db: Session, siblings: list, target, direction: str) -> None:
    siblings = sorted(siblings, key=lambda x: (x.sequence, x.id))
    i = siblings.index(target)
    j = i - 1 if direction == "up" else i + 1
    if 0 <= j < len(siblings):
        siblings[i], siblings[j] = siblings[j], siblings[i]
    for n, item in enumerate(siblings, 1):  # renumber 1..n so gaps/duplicates self-heal
        item.sequence = n
    db.commit()


@router.post("/modules/{module_id}/move", summary="Move a module up or down within its course")
def move_module(module_id: int, body: MoveIn, db: Session = Depends(get_db)):
    m = get_or_404(db, Module, module_id, "Module")
    _move(db, list(db.scalars(select(Module).where(Module.course_id == m.course_id))), m, body.direction)
    return {"id": m.id, "sequence": m.sequence}


@router.post("/lessons/{lesson_id}/move", summary="Move a lesson up or down within its module")
def move_lesson(lesson_id: int, body: MoveIn, db: Session = Depends(get_db)):
    l = get_or_404(db, Lesson, lesson_id, "Lesson")
    _move(db, list(db.scalars(select(Lesson).where(Lesson.module_id == l.module_id))), l, body.direction)
    return {"id": l.id, "sequence": l.sequence}


@router.post("/questions/{question_id}/move", summary="Move a question up or down within its quiz")
def move_question(question_id: int, body: MoveIn, db: Session = Depends(get_db)):
    q = get_or_404(db, Question, question_id, "Question")
    _move(db, list(db.scalars(select(Question).where(Question.assessment_id == q.assessment_id))), q, body.direction)
    return {"id": q.id, "sequence": q.sequence}


# ---------------- student activity ----------------
@router.get("/users/{user_id}/activity", response_model=StudentActivity, summary="One student's courses, progress and quiz results")
def user_activity(user_id: int, db: Session = Depends(get_db)):
    u = get_or_404(db, User, user_id, "User")
    enrollments = list(db.scalars(select(Enrollment).where(Enrollment.user_id == u.id).order_by(Enrollment.enrolled_at.desc())))
    items = course_items(db, [e.course for e in enrollments], u.id)
    courses = [dict(course_id=it["id"], title=it["title"], status=it["status"], enrolled_at=e.enrolled_at, total_lessons=it["total_lessons"],
                    completed_lessons=it["completed_lessons"], percent=it["progress_percent"]) for e, it in zip(enrollments, items)]
    subs = [s for s in db.scalars(select(Submission).where(Submission.user_id == u.id).order_by(Submission.submitted_at.desc(), Submission.id.desc())) if s.result]
    results = [dict(submission_id=s.id, assessment_id=s.assessment_id, assessment_title=s.assessment.title, course_title=s.assessment.course.title,
                    percentage=s.result.percentage, passed=s.result.passed, submitted_at=s.submitted_at) for s in subs]
    done = db.scalar(select(func.count(LessonProgress.id)).where(LessonProgress.user_id == u.id, LessonProgress.status == "completed")) or 0
    avg = round(sum(s.result.percentage for s in subs) / len(subs), 1) if subs else None
    return dict(user=u, enrolled_courses=len(courses), lessons_completed=done, quizzes_taken=len(subs), average_score=avg, courses=courses, results=results)


# ---------------- course report ----------------
@router.get("/courses/{course_id}/report", response_model=CourseReport, summary="Per-course learning report")
def course_report(course_id: int, db: Session = Depends(get_db)):
    course = get_or_404(db, Course, course_id, "Course")
    lessons = course_lessons(db, course.id)
    lesson_ids = [l.id for l in lessons]
    learners = list(db.scalars(select(User).join(Enrollment, Enrollment.user_id == User.id).where(Enrollment.course_id == course.id).order_by(User.name)))
    uids = [u.id for u in learners]
    n = len(uids)

    per_lesson = dict(db.execute(select(LessonProgress.lesson_id, func.count(LessonProgress.id))
                                 .where(LessonProgress.lesson_id.in_(lesson_ids), LessonProgress.user_id.in_(uids), LessonProgress.status == "completed")
                                 .group_by(LessonProgress.lesson_id)).all())
    per_user = dict(db.execute(select(LessonProgress.user_id, func.count(LessonProgress.id))
                               .where(LessonProgress.lesson_id.in_(lesson_ids), LessonProgress.user_id.in_(uids), LessonProgress.status == "completed")
                               .group_by(LessonProgress.user_id)).all())
    total = len(lessons)
    lesson_rows = [dict(lesson_id=l.id, title=l.title, module_title=l.module.title, completed_count=per_lesson.get(l.id, 0),
                        percent=round(per_lesson.get(l.id, 0) / n * 100) if n else 0) for l in lessons]

    quizzes = []
    for a in course.assessments:
        row = db.execute(select(func.count(Result.id), func.avg(Result.percentage), func.sum(cast(Result.passed, Integer)))
                         .join(Submission, Submission.id == Result.submission_id).where(Submission.assessment_id == a.id)).one()
        attempts = row[0] or 0
        correct = {qid: (cnt, ok or 0) for qid, cnt, ok in db.execute(
            select(Answer.question_id, func.count(Answer.id), func.sum(cast(Answer.is_correct, Integer)))
            .join(Submission, Submission.id == Answer.submission_id).where(Submission.assessment_id == a.id).group_by(Answer.question_id))}
        qrows = [dict(question_id=q.id, question_text=q.question_text, attempts=correct.get(q.id, (0, 0))[0],
                      correct_percent=round(correct[q.id][1] / correct[q.id][0] * 100, 1) if q.id in correct and correct[q.id][0] else None) for q in a.questions]
        qrows.sort(key=lambda r: (r["correct_percent"] is None, r["correct_percent"] if r["correct_percent"] is not None else 0))  # hardest first
        quizzes.append(dict(assessment_id=a.id, title=a.title, attempts=attempts, average_percentage=round(row[1], 1) if row[1] is not None else None,
                            pass_rate=round((row[2] or 0) / attempts * 100, 1) if attempts else None, questions=qrows))

    best = {}
    for uid, pct in db.execute(select(Submission.user_id, func.avg(Result.percentage)).join(Result, Result.submission_id == Submission.id)
                               .join(Assessment, Assessment.id == Submission.assessment_id)
                               .where(Assessment.course_id == course.id, Submission.user_id.in_(uids)).group_by(Submission.user_id)):
        best[uid] = round(pct, 1)
    learner_rows = [dict(user_id=u.id, name=u.name, email=u.email, completed_lessons=per_user.get(u.id, 0),
                         percent=round(per_user.get(u.id, 0) / total * 100) if total else 0, best_quiz_average=best.get(u.id)) for u in learners]
    finished = sum(1 for r in learner_rows if total and r["completed_lessons"] >= total)
    avg_progress = round(sum(r["percent"] for r in learner_rows) / n) if n else 0
    return dict(course_id=course.id, title=course.title, enrollments=n, total_lessons=total, average_progress=avg_progress,
                completion_rate=round(finished / n * 100) if n else 0, lessons=lesson_rows, quizzes=quizzes, learners=learner_rows)
