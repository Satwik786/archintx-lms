"""Shared query helpers so routers stay thin."""
from sqlalchemy import and_, func, select
from sqlalchemy.orm import Session

from .errors import not_found
from .models import (Assessment, Course, Enrollment, Lesson, LessonProgress,
                     Module, Question, Result, Submission)


def get_or_404(db: Session, model, ident, label: str):
    obj = db.get(model, ident)
    if obj is None:
        raise not_found(label)
    return obj


def paginate(db: Session, stmt, page: int, page_size: int) -> tuple[list, int, int]:
    total = db.scalar(select(func.count()).select_from(stmt.order_by(None).subquery())) or 0
    items = db.scalars(stmt.offset((page - 1) * page_size).limit(page_size)).unique().all()
    pages = max(1, -(-total // page_size))
    return items, total, pages


def next_sequence(db: Session, col, where) -> int:
    return (db.scalar(select(func.max(col)).where(where)) or 0) + 1


def course_lessons(db: Session, course_id: int) -> list[Lesson]:
    return list(db.scalars(
        select(Lesson).join(Module, Lesson.module_id == Module.id)
        .where(Module.course_id == course_id)
        .order_by(Module.sequence, Module.id, Lesson.sequence, Lesson.id)))


def completed_lesson_ids(db: Session, user_id: int, course_id: int) -> set[int]:
    return set(db.scalars(
        select(LessonProgress.lesson_id)
        .join(Lesson, Lesson.id == LessonProgress.lesson_id)
        .join(Module, Module.id == Lesson.module_id)
        .where(Module.course_id == course_id, LessonProgress.user_id == user_id, LessonProgress.status == "completed")))


def is_enrolled(db: Session, user_id: int, course_id: int) -> bool:
    return db.scalar(select(Enrollment.id).where(Enrollment.user_id == user_id, Enrollment.course_id == course_id)) is not None


def course_items(db: Session, courses: list[Course], user_id: int | None = None) -> list[dict]:
    ids = [c.id for c in courses]
    if not ids:
        return []

    def counts(stmt):
        return dict(db.execute(stmt).all())

    mods = counts(select(Module.course_id, func.count(Module.id)).where(Module.course_id.in_(ids)).group_by(Module.course_id))
    lessons = counts(select(Module.course_id, func.count(Lesson.id)).join(Lesson, Lesson.module_id == Module.id)
                     .where(Module.course_id.in_(ids)).group_by(Module.course_id))
    enr = counts(select(Enrollment.course_id, func.count(Enrollment.id)).where(Enrollment.course_id.in_(ids)).group_by(Enrollment.course_id))
    mine: set[int] = set()
    done: dict[int, int] = {}
    if user_id:
        mine = set(db.scalars(select(Enrollment.course_id).where(Enrollment.user_id == user_id, Enrollment.course_id.in_(ids))))
        done = counts(
            select(Module.course_id, func.count(LessonProgress.id))
            .join(Lesson, Lesson.module_id == Module.id)
            .join(LessonProgress, and_(LessonProgress.lesson_id == Lesson.id, LessonProgress.user_id == user_id, LessonProgress.status == "completed"))
            .where(Module.course_id.in_(ids)).group_by(Module.course_id))
    out = []
    for c in courses:
        total, comp = lessons.get(c.id, 0), done.get(c.id, 0)
        out.append(dict(
            id=c.id, title=c.title, description=c.description, category=c.category, level=c.level, status=c.status,
            module_count=mods.get(c.id, 0), total_lessons=total, completed_lessons=comp,
            progress_percent=round(comp / total * 100) if total else 0,
            enrollment_count=enr.get(c.id, 0), enrolled=c.id in mine, created_at=c.created_at))
    return out


def assessment_brief(db: Session, a: Assessment, user_id: int | None = None) -> dict:
    qcount = db.scalar(select(func.count(Question.id)).where(Question.assessment_id == a.id)) or 0
    attempts, best, passed = 0, None, False
    if user_id:
        row = db.execute(
            select(func.count(Submission.id), func.max(Result.percentage), func.max(Result.passed))
            .join(Result, Result.submission_id == Submission.id)
            .where(Submission.user_id == user_id, Submission.assessment_id == a.id)).one()
        attempts, best, passed = row[0] or 0, row[1], bool(row[2])
    return dict(id=a.id, title=a.title, description=a.description, total_marks=a.total_marks,
                pass_percentage=a.pass_percentage, is_published=a.is_published, question_count=qcount,
                attempts=attempts, best_percentage=best, passed=passed)


def course_detail(db: Session, course: Course, user_id: int | None, include_drafts: bool = False) -> dict:
    base = course_items(db, [course], user_id)[0]
    done = completed_lesson_ids(db, user_id, course.id) if user_id else set()
    modules = [dict(id=m.id, title=m.title, sequence=m.sequence, lessons=[
        dict(id=l.id, title=l.title, content_type=l.content_type, duration_minutes=l.duration_minutes,
             sequence=l.sequence, completed=l.id in done) for l in m.lessons]) for m in course.modules]
    assessments = [assessment_brief(db, a, user_id) for a in course.assessments if include_drafts or a.is_published]
    return {**base, "modules": modules, "assessments": assessments}


def recalc_total_marks(db: Session, assessment: Assessment) -> None:
    assessment.total_marks = db.scalar(select(func.coalesce(func.sum(Question.marks), 0)).where(Question.assessment_id == assessment.id)) or 0
