import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { json, mountAs } from "./helpers";

beforeEach(() => sessionStorage.clear());
afterEach(() => vi.restoreAllMocks());

const quiz = { id: 5, course_id: 1, course_title: "Python Fundamentals", title: "Module 1 quiz", description: "", total_marks: 3, pass_percentage: 60,
  questions: [
    { id: 11, question_text: "Which keyword defines a function?", question_type: "single", options: ["function", "def", "define"], marks: 2 },
    { id: 12, question_text: "Python uses indentation.", question_type: "true_false", options: ["True", "False"], marks: 1 },
  ] };
const result = { submission_id: 9, assessment_id: 5, assessment_title: "Module 1 quiz", course_id: 1, score: 2, total_marks: 3, percentage: 66.7, passed: true, pass_percentage: 60, submitted_at: "2026-02-01T10:00:00Z",
  review: [{ question_id: 11, question_text: "Which keyword defines a function?", options: ["function", "def", "define"], selected_index: 1, correct_index: 1, is_correct: true, marks: 2, awarded: 2 },
           { question_id: 12, question_text: "Python uses indentation.", options: ["True", "False"], selected_index: null, correct_index: 0, is_correct: false, marks: 1, awarded: 0 }] };

describe("quiz journey", () => {
  it("answers every question, submits the server-graded answers and shows the result", async () => {
    const calls = mountAs("student", "/quiz/5", { "GET /assessments/5": quiz, "POST /assessments/5/submit": () => json(201, result), "GET /submissions/9": result });
    expect(await screen.findByText("Question 1 / 2")).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText(/B\.\s*def$/));
    await userEvent.click(screen.getByRole("button", { name: "Save & continue" }));
    expect(screen.getByText("Question 2 / 2")).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText("True"));
    await userEvent.click(screen.getByRole("button", { name: "Submit quiz" }));

    expect(await screen.findByRole("heading", { name: "You passed" })).toBeInTheDocument();
    expect(screen.getByText(/66.7%/)).toBeInTheDocument();
    const submit = calls.find((c) => c.method === "POST");
    expect(submit.body).toEqual({ answers: [{ question_id: 11, selected_index: 1 }, { question_id: 12, selected_index: 0 }] });
  });

  it("warns before submitting with unanswered questions", async () => {
    const calls = mountAs("student", "/quiz/5", { "GET /assessments/5": quiz, "POST /assessments/5/submit": () => json(201, result), "GET /submissions/9": result });
    await screen.findByText("Question 1 / 2");
    await userEvent.click(screen.getByRole("button", { name: "Question 2" }));
    await userEvent.click(screen.getByRole("button", { name: "Submit quiz" }));
    expect(await screen.findByText(/answered 0 of 2/i)).toBeInTheDocument();
    expect(calls.some((c) => c.method === "POST")).toBe(false);
    await userEvent.click(screen.getByRole("button", { name: "Submit anyway" }));
    await waitFor(() => expect(calls.some((c) => c.method === "POST")).toBe(true));
    expect(calls.find((c) => c.method === "POST").body.answers.every((a) => a.selected_index === null)).toBe(true);
  });

  it("shows a clear message when the student is not enrolled", async () => {
    mountAs("student", "/quiz/5", { "GET /assessments/5": () => json(403, { error: { code: "not_enrolled", message: "Enroll in this course to access its content." } }) });
    expect(await screen.findByRole("alert")).toHaveTextContent("Enroll in this course");
  });
});
