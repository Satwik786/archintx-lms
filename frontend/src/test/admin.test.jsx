import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { json, mountAs } from "./helpers";

beforeEach(() => sessionStorage.clear());
afterEach(() => vi.restoreAllMocks());

const course = { id: 1, title: "Python Fundamentals", description: "d", category: "Programming", level: "Beginner", status: "published", module_count: 2, total_lessons: 2,
  completed_lessons: 0, progress_percent: 0, enrollment_count: 1, enrolled: false, created_at: "2026-01-01T00:00:00Z",
  modules: [
    { id: 10, title: "Getting started", sequence: 1, lessons: [{ id: 100, title: "What is Python?", content_type: "text", duration_minutes: 5, sequence: 1, completed: false }] },
    { id: 11, title: "Functions", sequence: 2, lessons: [] },
  ], assessments: [] };

describe("admin content management", () => {
  it("keeps focus while typing in a popup form (regression: one character at a time)", async () => {
    mountAs("admin", "/admin/courses/1", { "GET /admin/courses/1": course });
    await userEvent.click(await screen.findByRole("button", { name: "New quiz" }));
    const input = await screen.findByLabelText("Quiz title");
    await userEvent.type(input, "Module 2 quiz"); // would stop after 1 char if the dialog stole focus on every keystroke
    expect(input).toHaveValue("Module 2 quiz");
    expect(input).toHaveFocus();
  });

  it("creates a quiz and sends the typed title to the API", async () => {
    const calls = mountAs("admin", "/admin/courses/1", { "GET /admin/courses/1": course, "POST /admin/courses/1/assessments": () => json(201, { id: 7, title: "Module 2 quiz" }), "GET /admin/assessments/7": { id: 7, course_id: 1, title: "Module 2 quiz", description: "", total_marks: 0, pass_percentage: 60, is_published: false, question_count: 0, questions: [] } });
    await userEvent.click(await screen.findByRole("button", { name: "New quiz" }));
    await userEvent.type(await screen.findByLabelText("Quiz title"), "Module 2 quiz");
    await userEvent.click(screen.getByRole("button", { name: "Create quiz" }));
    await waitFor(() => expect(calls.find((c) => c.method === "POST").body).toEqual({ title: "Module 2 quiz" }));
    expect(await screen.findByRole("heading", { name: "Module 2 quiz" })).toBeInTheDocument();
  });

  it("reorders modules with the move controls", async () => {
    const calls = mountAs("admin", "/admin/courses/1", { "GET /admin/courses/1": course, "POST /admin/modules/11/move": { id: 11, sequence: 1 } });
    await screen.findByText(/Getting started/);
    expect(screen.getByRole("button", { name: "Move module Getting started up" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Move module Functions up" }));
    await waitFor(() => expect(calls.some((c) => c.url.includes("/admin/modules/11/move"))).toBe(true));
    expect(calls.find((c) => c.method === "POST").body).toEqual({ direction: "up" });
  });

  it("shows server-side validation errors next to the field in the lesson form", async () => {
    mountAs("admin", "/admin/courses/1", { "GET /admin/courses/1": course, "POST /admin/modules/10/lessons": () => json(422, { error: { code: "validation_error", message: "Fix", fields: { title: "String should have at least 2 characters" } } }) });
    await userEvent.click((await screen.findAllByRole("button", { name: "+ Add lesson" }))[0]);
    const dlg = await screen.findByRole("dialog");
    await userEvent.type(within(dlg).getByLabelText("Lesson text"), "Body");
    await userEvent.click(within(dlg).getByRole("button", { name: "Add lesson" }));
    expect(await within(dlg).findByText("String should have at least 2 characters")).toBeInTheDocument();
  });
});

describe("admin reports", () => {
  it("renders a student's activity", async () => {
    mountAs("admin", "/admin/users/2", { "GET /admin/users/2/activity": { user: { id: 2, name: "Asha Student", email: "a@x.com", role: "student", is_active: true, created_at: "2026-01-01T00:00:00Z" },
      enrolled_courses: 1, lessons_completed: 3, quizzes_taken: 1, average_score: 80, courses: [{ course_id: 1, title: "Python Fundamentals", status: "published", enrolled_at: "2026-01-02T00:00:00Z", total_lessons: 6, completed_lessons: 3, percent: 50 }],
      results: [{ submission_id: 4, assessment_id: 1, assessment_title: "Module 1 quiz", course_title: "Python Fundamentals", percentage: 80, passed: true, submitted_at: "2026-01-05T00:00:00Z" }] } });
    expect(await screen.findByRole("heading", { name: "Asha Student" })).toBeInTheDocument();
    expect(screen.getByText("3 of 6 lessons", { exact: false })).toBeInTheDocument();
    expect(screen.getByText("Passed")).toBeInTheDocument();
  });

  it("renders a course report with hardest questions first and an empty state when nobody enrolled", async () => {
    mountAs("admin", "/admin/courses/1/report", { "GET /admin/courses/1/report": { course_id: 1, title: "Python Fundamentals", enrollments: 2, total_lessons: 2, average_progress: 50, completion_rate: 0,
      lessons: [{ lesson_id: 1, title: "L1", module_title: "M1", completed_count: 2, percent: 100 }],
      quizzes: [{ assessment_id: 1, title: "Quiz A", attempts: 2, average_percentage: 40, pass_rate: 0, questions: [{ question_id: 1, question_text: "Hard one", attempts: 2, correct_percent: 0 }, { question_id: 2, question_text: "Easy one", attempts: 2, correct_percent: 100 }] }],
      learners: [{ user_id: 2, name: "Asha", email: "a@x.com", completed_lessons: 1, percent: 50, best_quiz_average: 40 }] } });
    expect(await screen.findByText("Lesson completion")).toBeInTheDocument();
    const rows = screen.getAllByRole("row").map((r) => r.textContent);
    expect(rows.findIndex((t) => t.includes("Hard one"))).toBeLessThan(rows.findIndex((t) => t.includes("Easy one")));
  });

  it("shows the empty state for a course with no learners", async () => {
    mountAs("admin", "/admin/courses/1/report", { "GET /admin/courses/1/report": { course_id: 1, title: "Empty", enrollments: 0, total_lessons: 0, average_progress: 0, completion_rate: 0, lessons: [], quizzes: [], learners: [] } });
    expect(await screen.findByText("No learners yet")).toBeInTheDocument();
  });
});
