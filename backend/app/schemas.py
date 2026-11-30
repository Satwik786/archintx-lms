import re
from datetime import datetime
from typing import Generic, Literal, TypeVar

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

T = TypeVar("T")


class Page(BaseModel, Generic[T]):
    items: list[T]
    total: int
    page: int
    page_size: int
    pages: int


def _password(v: str) -> str:
    if len(v) < 8:
        raise ValueError("Password must be at least 8 characters")
    if len(v.encode()) > 72:
        raise ValueError("Password must be at most 72 bytes")
    if not re.search(r"[A-Za-z]", v) or not re.search(r"\d", v):
        raise ValueError("Password must include a letter and a number")
    return v


# ---------- auth ----------
class RegisterIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str

    _pw = field_validator("password")(_password)

    @field_validator("name")
    @classmethod
    def _strip(cls, v: str) -> str:
        return v.strip()


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=200)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    email: str
    role: str
    is_active: bool
    created_at: datetime


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserOut


class ProfileUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    current_password: str | None = None
    new_password: str | None = None

    @field_validator("new_password")
    @classmethod
    def _pw(cls, v):
        return _password(v) if v is not None else v

    @model_validator(mode="after")
    def _need_current(self):
        if self.new_password and not self.current_password:
            raise ValueError("Enter your current password to set a new one")
        return self


# ---------- admin inputs ----------
class CourseIn(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    description: str = Field(default="", max_length=5000)
    category: str = Field(default="General", min_length=1, max_length=80)
    level: Literal["Beginner", "Intermediate", "Advanced"] = "Beginner"
    status: Literal["draft", "published"] = "draft"


class ModuleIn(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    sequence: int | None = Field(default=None, ge=1)


class LessonIn(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    content_type: Literal["text", "video", "link"] = "text"
    content_url: str | None = Field(default=None, max_length=1000)
    content_text: str | None = Field(default=None, max_length=50000)
    duration_minutes: int = Field(default=5, ge=0, le=600)
    sequence: int | None = Field(default=None, ge=1)

    @field_validator("content_url")
    @classmethod
    def _url(cls, v):
        if v and not re.match(r"^https?://", v):
            raise ValueError("URL must start with http:// or https://")
        return v or None

    @model_validator(mode="after")
    def _content(self):
        if self.content_type in ("video", "link") and not self.content_url:
            raise ValueError("A URL is required for video and link lessons")
        if self.content_type == "text" and not (self.content_text or "").strip():
            raise ValueError("Lesson text is required")
        return self


class AssessmentIn(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    description: str = Field(default="", max_length=2000)
    pass_percentage: int = Field(default=60, ge=1, le=100)
    is_published: bool = False


class QuestionIn(BaseModel):
    question_text: str = Field(min_length=3, max_length=2000)
    question_type: Literal["single", "true_false"] = "single"
    options: list[str] = Field(default_factory=list)
    correct_index: int = Field(ge=0)
    marks: int = Field(default=1, ge=1, le=100)
    sequence: int | None = Field(default=None, ge=1)

    @model_validator(mode="after")
    def _opts(self):
        if self.question_type == "true_false":
            self.options = ["True", "False"]
        opts = [o.strip() for o in self.options]
        if len(opts) < 2 or len(opts) > 6 or any(not o for o in opts):
            raise ValueError("Provide between 2 and 6 non-empty options")
        if self.correct_index >= len(opts):
            raise ValueError("Correct answer must be one of the options")
        self.options = opts
        return self


class AdminUserUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    role: Literal["student", "admin"] | None = None
    is_active: bool | None = None


class AdminEnrollIn(BaseModel):
    user_id: int
    course_id: int


# ---------- learner inputs ----------
class AnswerIn(BaseModel):
    question_id: int
    selected_index: int | None = Field(default=None, ge=0)


class SubmitIn(BaseModel):
    answers: list[AnswerIn] = Field(max_length=200)


# ---------- outputs ----------
class LessonBrief(BaseModel):
    id: int
    title: str
    content_type: str
    duration_minutes: int
    sequence: int
    completed: bool = False


class ModuleOut(BaseModel):
    id: int
    title: str
    sequence: int
    lessons: list[LessonBrief]


class AssessmentBrief(BaseModel):
    id: int
    title: str
    description: str = ""
    total_marks: int
    pass_percentage: int
    is_published: bool
    question_count: int
    attempts: int = 0
    best_percentage: float | None = None
    passed: bool = False


class CourseItem(BaseModel):
    id: int
    title: str
    description: str
    category: str
    level: str
    status: str
    module_count: int
    total_lessons: int
    completed_lessons: int
    progress_percent: int
    enrollment_count: int
    enrolled: bool
    created_at: datetime


class CourseDetail(CourseItem):
    modules: list[ModuleOut]
    assessments: list[AssessmentBrief]


class LessonOut(BaseModel):
    id: int
    title: str
    content_type: str
    content_url: str | None
    content_text: str | None
    duration_minutes: int
    course_id: int
    course_title: str
    module_title: str
    completed: bool
    prev_lesson_id: int | None
    next_lesson_id: int | None
    position: int
    total_lessons: int


class QuestionPublic(BaseModel):
    id: int
    question_text: str
    question_type: str
    options: list[str]
    marks: int


class QuestionAdmin(QuestionPublic):
    correct_index: int
    sequence: int


class AssessmentTake(BaseModel):
    id: int
    course_id: int
    course_title: str
    title: str
    description: str
    total_marks: int
    pass_percentage: int
    questions: list[QuestionPublic]


class AssessmentAdmin(AssessmentBrief):
    course_id: int
    questions: list[QuestionAdmin]


class ReviewItem(BaseModel):
    question_id: int
    question_text: str
    options: list[str]
    selected_index: int | None
    correct_index: int
    is_correct: bool
    marks: int
    awarded: int


class SubmissionOut(BaseModel):
    submission_id: int
    assessment_id: int
    assessment_title: str
    course_id: int
    score: int
    total_marks: int
    percentage: float
    passed: bool
    pass_percentage: int
    submitted_at: datetime
    review: list[ReviewItem]


class ResultBrief(BaseModel):
    submission_id: int
    assessment_id: int
    assessment_title: str
    course_title: str
    percentage: float
    passed: bool
    submitted_at: datetime


class CourseProgress(BaseModel):
    course_id: int
    title: str
    total_lessons: int
    completed_lessons: int
    percent: int
    next_lesson_id: int | None


class UpcomingItem(BaseModel):
    kind: str
    assessment_id: int
    title: str
    course_id: int
    course_title: str


class ProgressOut(BaseModel):
    enrolled_courses: int
    completed_lessons: int
    overall_percent: int
    quizzes_taken: int
    average_score: float | None
    courses: list[CourseProgress]
    upcoming: list[UpcomingItem]
    recent_results: list[ResultBrief]


class EnrollmentOut(BaseModel):
    id: int
    user_id: int
    user_name: str
    user_email: str
    course_id: int
    course_title: str
    enrolled_at: datetime


class TopCourse(BaseModel):
    course_id: int
    title: str
    enrollments: int
    completion_percent: int


class AnalyticsOut(BaseModel):
    active_learners: int
    total_users: int
    published_courses: int
    draft_courses: int
    total_enrollments: int
    quizzes_submitted: int
    average_score: float | None
    pass_rate: float | None
    lessons_completed: int
    top_courses: list[TopCourse]
    recent_courses: list[CourseItem]
    recent_signups: list[UserOut]


# ---------- admin: reports, activity, ordering ----------
class MoveIn(BaseModel):
    direction: Literal["up", "down"]


class StudentCourseRow(BaseModel):
    course_id: int
    title: str
    status: str
    enrolled_at: datetime
    total_lessons: int
    completed_lessons: int
    percent: int


class StudentActivity(BaseModel):
    user: UserOut
    enrolled_courses: int
    lessons_completed: int
    quizzes_taken: int
    average_score: float | None
    courses: list[StudentCourseRow]
    results: list[ResultBrief]


class LessonReportRow(BaseModel):
    lesson_id: int
    title: str
    module_title: str
    completed_count: int
    percent: int


class QuestionReportRow(BaseModel):
    question_id: int
    question_text: str
    attempts: int
    correct_percent: float | None


class QuizReportRow(BaseModel):
    assessment_id: int
    title: str
    attempts: int
    average_percentage: float | None
    pass_rate: float | None
    questions: list[QuestionReportRow]


class LearnerReportRow(BaseModel):
    user_id: int
    name: str
    email: str
    completed_lessons: int
    percent: int
    best_quiz_average: float | None


class CourseReport(BaseModel):
    course_id: int
    title: str
    enrollments: int
    total_lessons: int
    average_progress: int
    completion_rate: int
    lessons: list[LessonReportRow]
    quizzes: list[QuizReportRow]
    learners: list[LearnerReportRow]
