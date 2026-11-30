from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import current_user
from ..errors import AppError, not_found
from ..models import (Answer, Assessment, Course, Enrollment, Lesson,
                      LessonProgress, Module, Question, Result, Submission, User)
from ..schemas import (AssessmentTake, ProgressOut, ResultBrief, SubmissionOut, SubmitIn, LessonOut)
from ..services import (completed_lesson_ids, course_items, course_lessons, get_or_404, is_enrolled)

router = APIRouter(tags=["Learning"])


def _ensure_access(db: Session, user: User, course: Course) -> None:
    if user.role == "admin":
        return
    if course.status != "published":
        raise not_found("Course")
    if not is_enrolled(db, user.id, course.id):
        raise AppError(403, "not_enrolled", "Enroll in this course to access its content.")


def _lesson_context(db: Session, lesson_id: int) -> tuple[Lesson, Module, Course]:
    lesson = get_or_404(db, Lesson, lesson_id, "Lesson")
    return lesson, lesson.module, lesson.module.course


@router.get("/lessons/{lesson_id}", response_model=LessonOut, summary="Get lesson content (enrolled students)")
def get_lesson(lesson_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    lesson, module, course = _lesson_context(db, lesson_id)
    _ensure_access(db, user, course)
    ordered = course_lessons(db, course.id)
    idx = next(i for i, l in enumerate(ordered) if l.id == lesson.id)
    return LessonOut(
        id=lesson.id, title=lesson.title, content_type=lesson.content_type, content_url=lesson.content_url,
        content_text=lesson.content_text, duration_minutes=lesson.duration_minutes, course_id=course.id,
        course_title=course.title, module_title=module.title,
        completed=lesson.id in completed_lesson_ids(db, user.id, course.id),
        prev_lesson_id=ordered[idx - 1].id if idx > 0 else None,
        next_lesson_id=ordered[idx + 1].id if idx + 1 < len(ordered) else None,
        position=idx + 1, total_lessons=len(ordered))


@router.post("/lessons/{lesson_id}/complete", summary="Mark a lesson completed (idempotent)")
def complete_lesson(lesson_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    lesson, _, course = _lesson_context(db, lesson_id)
    if user.role != "admin" and not is_enrolled(db, user.id, course.id):
        raise AppError(403, "not_enrolled", "Enroll in this course to track progress.")
    _ensure_access(db, user, course)
    row = db.scalar(select(LessonProgress).where(LessonProgress.user_id == user.id, LessonProgress.lesson_id == lesson_id))
    if not row:
        db.add(LessonProgress(user_id=user.id, lesson_id=lesson_id, status="completed", completed_at=datetime.now(timezone.utc)))
        db.commit()
    done = len(completed_lesson_ids(db, user.id, course.id))
    total = len(course_lessons(db, course.id))
    return {"lesson_id": lesson_id, "completed": True, "course_completed_lessons": done, "course_total_lessons": total,
            "course_percent": round(done / total * 100) if total else 0}


@router.get("/assessments/{assessment_id}", response_model=AssessmentTake, summary="Get quiz questions (answers hidden)")
def get_assessment(assessment_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    a = get_or_404(db, Assessment, assessment_id, "Quiz")
    if not a.is_published and user.role != "admin":
        raise not_found("Quiz")
    _ensure_access(db, user, a.course)
    return AssessmentTake(id=a.id, course_id=a.course_id, course_title=a.course.title, title=a.title, description=a.description,
                          total_marks=a.total_marks, pass_percentage=a.pass_percentage,
                          questions=[dict(id=q.id, question_text=q.question_text, question_type=q.question_type, options=q.options, marks=q.marks) for q in a.questions])


def _submission_out(db: Session, sub: Submission) -> SubmissionOut:
    a, res = sub.assessment, sub.result
    questions = {q.id: q for q in a.questions}
    review = []
    for ans in sorted(sub.answers, key=lambda x: questions[x.question_id].sequence if x.question_id in questions else 0):
        q = questions.get(ans.question_id)
        if not q:
            continue
        review.append(dict(question_id=q.id, question_text=q.question_text, options=q.options, selected_index=ans.selected_answer,
                           correct_index=q.correct_index, is_correct=ans.is_correct, marks=q.marks, awarded=q.marks if ans.is_correct else 0))
    return SubmissionOut(submission_id=sub.id, assessment_id=a.id, assessment_title=a.title, course_id=a.course_id,
                         score=res.score, total_marks=res.total_marks, percentage=res.percentage, passed=res.passed,
                         pass_percentage=a.pass_percentage, submitted_at=sub.submitted_at, review=review)


@router.post("/assessments/{assessment_id}/submit", response_model=SubmissionOut, status_code=201, summary="Submit quiz answers and get the graded result")
def submit_assessment(assessment_id: int, body: SubmitIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    a = get_or_404(db, Assessment, assessment_id, "Quiz")
    if not a.is_published:
        raise not_found("Quiz")
    _ensure_access(db, user, a.course)
    if not a.questions:
        raise AppError(400, "empty_quiz", "This quiz has no questions yet.")
    questions = {q.id: q for q in a.questions}
    chosen: dict[int, int | None] = {}
    for ans in body.answers:
        q = questions.get(ans.question_id)
        if not q:
            raise AppError(422, "invalid_question", f"Question {ans.question_id} does not belong to this quiz.")
        if ans.selected_index is not None and ans.selected_index >= len(q.options):
            raise AppError(422, "invalid_option", f"Option {ans.selected_index} is not valid for question {q.id}.")
        chosen[q.id] = ans.selected_index
    sub = Submission(user_id=user.id, assessment_id=a.id)
    db.add(sub)
    db.flush()
    score = total = 0
    for q in a.questions:  # grading happens only on the server
        sel = chosen.get(q.id)
        ok = sel is not None and sel == q.correct_index
        total += q.marks
        score += q.marks if ok else 0
        db.add(Answer(submission_id=sub.id, question_id=q.id, selected_answer=sel, is_correct=ok))
    pct = round(score / total * 100, 1) if total else 0.0
    db.add(Result(submission_id=sub.id, score=score, total_marks=total, percentage=pct, passed=pct >= a.pass_percentage))
    db.commit()
    db.refresh(sub)
    return _submission_out(db, sub)


@router.get("/submissions/{submission_id}", response_model=SubmissionOut, summary="View a graded submission with answer review")
def get_submission(submission_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    sub = get_or_404(db, Submission, submission_id, "Result")
    if sub.user_id != user.id and user.role != "admin":
        raise not_found("Result")
    return _submission_out(db, sub)


def _result_brief(sub: Submission) -> dict:
    return dict(submission_id=sub.id, assessment_id=sub.assessment_id, assessment_title=sub.assessment.title,
                course_title=sub.assessment.course.title, percentage=sub.result.percentage, passed=sub.result.passed, submitted_at=sub.submitted_at)


@router.get("/me/results", response_model=list[ResultBrief], summary="All of the current student's quiz results")
def my_results(user: User = Depends(current_user), db: Session = Depends(get_db)):
    subs = db.scalars(select(Submission).where(Submission.user_id == user.id).order_by(Submission.submitted_at.desc(), Submission.id.desc()))
    return [_result_brief(s) for s in subs if s.result]


@router.get("/me/progress", response_model=ProgressOut, summary="Current student's learning progress")
def my_progress(user: User = Depends(current_user), db: Session = Depends(get_db)):
    courses = list(db.scalars(select(Course).join(Enrollment, Enrollment.course_id == Course.id)
                              .where(Enrollment.user_id == user.id, Course.status == "published").order_by(Enrollment.enrolled_at.desc())))
    items = course_items(db, courses, user.id)
    rows = []
    for c, it in zip(courses, items):
        done = completed_lesson_ids(db, user.id, c.id)
        nxt = next((l.id for l in course_lessons(db, c.id) if l.id not in done), None)
        rows.append(dict(course_id=c.id, title=c.title, total_lessons=it["total_lessons"], completed_lessons=it["completed_lessons"],
                         percent=it["progress_percent"], next_lesson_id=nxt))
    total = sum(r["total_lessons"] for r in rows)
    done_total = sum(r["completed_lessons"] for r in rows)
    course_ids = [c.id for c in courses]
    passed_ids = set(db.scalars(select(Submission.assessment_id).join(Result, Result.submission_id == Submission.id)
                                .where(Submission.user_id == user.id, Result.passed.is_(True))))
    upcoming = []
    if course_ids:
        for a in db.scalars(select(Assessment).where(Assessment.course_id.in_(course_ids), Assessment.is_published.is_(True)).order_by(Assessment.id)):
            if a.id not in passed_ids and a.questions:
                upcoming.append(dict(kind="quiz", assessment_id=a.id, title=a.title, course_id=a.course_id, course_title=a.course.title))
    subs = list(db.scalars(select(Submission).where(Submission.user_id == user.id).order_by(Submission.submitted_at.desc(), Submission.id.desc())))
    subs = [s for s in subs if s.result]
    avg = round(sum(s.result.percentage for s in subs) / len(subs), 1) if subs else None
    return ProgressOut(enrolled_courses=len(courses), completed_lessons=done_total, overall_percent=round(done_total / total * 100) if total else 0,
                       quizzes_taken=len(subs), average_score=avg, courses=rows, upcoming=upcoming[:6],
                       recent_results=[_result_brief(s) for s in subs[:5]])
