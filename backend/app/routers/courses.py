from typing import Literal

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import current_user, current_user_optional
from ..errors import AppError, not_found
from ..models import Course, Enrollment, User
from ..schemas import CourseDetail, CourseItem, Page
from ..services import course_detail, course_items, get_or_404, paginate

router = APIRouter(tags=["Courses"])


def course_query(q: str | None, category: str | None, level: str | None, sort: str):
    stmt = select(Course)
    if q:
        like = f"%{q.strip().lower()}%"
        stmt = stmt.where(or_(func.lower(Course.title).like(like), func.lower(Course.description).like(like)))
    if category:
        stmt = stmt.where(Course.category == category)
    if level:
        stmt = stmt.where(Course.level == level)
    if sort == "popular":
        stmt = stmt.outerjoin(Enrollment, Enrollment.course_id == Course.id).group_by(Course.id).order_by(func.count(Enrollment.id).desc(), Course.id)
    elif sort == "title":
        stmt = stmt.order_by(func.lower(Course.title))
    elif sort == "oldest":
        stmt = stmt.order_by(Course.created_at, Course.id)
    else:
        stmt = stmt.order_by(Course.created_at.desc(), Course.id.desc())
    return stmt


@router.get("/courses", response_model=Page[CourseItem], summary="List published courses")
def list_courses(
    q: str | None = None, category: str | None = None,
    level: Literal["Beginner", "Intermediate", "Advanced"] | None = None,
    sort: Literal["newest", "oldest", "title", "popular"] = "newest",
    page: int = Query(1, ge=1), page_size: int = Query(9, ge=1, le=50),
    db: Session = Depends(get_db), user: User | None = Depends(current_user_optional),
):
    stmt = course_query(q, category, level, sort).where(Course.status == "published")
    courses, total, pages = paginate(db, stmt, page, page_size)
    return Page(items=course_items(db, courses, user.id if user else None), total=total, page=page, page_size=page_size, pages=pages)


@router.get("/courses/categories", response_model=list[str])
def categories(db: Session = Depends(get_db)):
    return list(db.scalars(select(Course.category).where(Course.status == "published").distinct().order_by(Course.category)))


@router.get("/courses/{course_id}", response_model=CourseDetail, summary="Course details with modules and lessons")
def get_course(course_id: int, db: Session = Depends(get_db), user: User | None = Depends(current_user_optional)):
    course = get_or_404(db, Course, course_id, "Course")
    is_admin = bool(user and user.role == "admin")
    if course.status != "published" and not is_admin:
        raise not_found("Course")
    return course_detail(db, course, user.id if user else None, include_drafts=is_admin)


@router.post("/courses/{course_id}/enroll", status_code=201, summary="Enroll the current student")
def enroll(course_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    course = get_or_404(db, Course, course_id, "Course")
    if course.status != "published":
        raise not_found("Course")
    if db.scalar(select(Enrollment.id).where(Enrollment.user_id == user.id, Enrollment.course_id == course_id)):
        raise AppError(409, "already_enrolled", "You are already enrolled in this course.")
    db.add(Enrollment(user_id=user.id, course_id=course_id))
    db.commit()
    return {"enrolled": True, "course_id": course_id}


@router.delete("/courses/{course_id}/enroll", summary="Leave a course (progress is kept)")
def unenroll(course_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    enr = db.scalar(select(Enrollment).where(Enrollment.user_id == user.id, Enrollment.course_id == course_id))
    if not enr:
        raise not_found("Enrollment")
    db.delete(enr)
    db.commit()
    return {"enrolled": False, "course_id": course_id}


@router.get("/me/courses", response_model=list[CourseItem], summary="Courses the current student is enrolled in")
def my_courses(user: User = Depends(current_user), db: Session = Depends(get_db)):
    courses = list(db.scalars(select(Course).join(Enrollment, Enrollment.course_id == Course.id)
                              .where(Enrollment.user_id == user.id, Course.status == "published").order_by(Enrollment.enrolled_at.desc())))
    return course_items(db, courses, user.id)
