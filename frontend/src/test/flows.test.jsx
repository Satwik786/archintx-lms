import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { AuthProvider } from "../lib/auth";
import { ToastProvider } from "../components/ui";

const json = (status, body) => Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });
const user = (role) => ({ id: 1, name: "Asha Student", email: "a@x.com", role, is_active: true, created_at: "2026-01-01T00:00:00Z" });

function mount(path = "/") {
  return render(<MemoryRouter initialEntries={[path]}><AuthProvider><ToastProvider><App /></ToastProvider></AuthProvider></MemoryRouter>);
}
beforeEach(() => sessionStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe("auth flows", () => {
  it("redirects anonymous visitors to the login page", async () => {
    mount("/progress");
    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
  });

  it("shows client-side validation without calling the API", async () => {
    const f = vi.spyOn(globalThis, "fetch");
    mount("/login");
    await userEvent.click(await screen.findByRole("button", { name: "Sign in" }));
    expect(screen.getByText("Enter a valid email address.")).toBeInTheDocument();
    expect(screen.getByText("Enter your password.")).toBeInTheDocument();
    expect(f).not.toHaveBeenCalled();
  });

  it("shows the server error for bad credentials", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(() => json(401, { error: { code: "invalid_credentials", message: "Incorrect email or password." } }));
    mount("/login");
    await userEvent.type(await screen.findByLabelText("Email"), "a@x.com");
    await userEvent.type(screen.getByLabelText("Password"), "wrongpass1");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Incorrect email or password.");
  });

  it("signs a student in and lands on their dashboard with live progress data", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation((url) => {
      if (url.includes("/auth/login")) return json(200, { access_token: "t", token_type: "bearer", expires_in: 3600, user: user("student") });
      if (url.includes("/me/progress")) return json(200, { enrolled_courses: 1, completed_lessons: 2, overall_percent: 40, quizzes_taken: 0, average_score: null,
        courses: [{ course_id: 1, title: "Python Fundamentals", total_lessons: 5, completed_lessons: 2, percent: 40, next_lesson_id: 3 }],
        upcoming: [{ kind: "quiz", assessment_id: 1, title: "Module 1 quiz", course_id: 1, course_title: "Python Fundamentals" }], recent_results: [] });
      return json(404, { error: { message: "nope" } });
    });
    mount("/login");
    await userEvent.type(await screen.findByLabelText("Email"), "a@x.com");
    await userEvent.type(screen.getByLabelText("Password"), "Student@123");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("heading", { name: /Good (morning|afternoon|evening), Asha/ })).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Python Fundamentals" })).toBeInTheDocument();
    expect(screen.getByText("40% completed")).toBeInTheDocument();
    expect(screen.getByText("Module 1 quiz")).toBeInTheDocument();
    expect(sessionStorage.getItem("archintx_token")).toBe("t");
  });

  it("keeps students out of the admin area", async () => {
    sessionStorage.setItem("archintx_token", "t");
    vi.spyOn(globalThis, "fetch").mockImplementation((url) => {
      if (url.includes("/auth/me")) return json(200, user("student"));
      if (url.includes("/me/progress")) return json(200, { enrolled_courses: 0, completed_lessons: 0, overall_percent: 0, quizzes_taken: 0, average_score: null, courses: [], upcoming: [], recent_results: [] });
      return json(403, { error: { message: "forbidden" } });
    });
    mount("/admin/users");
    expect(await screen.findByText("You haven't enrolled in a course yet")).toBeInTheDocument();
    expect(screen.queryByText("Users")).not.toBeInTheDocument();
  });

  it("returns to sign-in with a notice when the session expires", async () => {
    sessionStorage.setItem("archintx_token", "old");
    vi.spyOn(globalThis, "fetch").mockImplementation((url) => {
      if (url.includes("/auth/me")) return json(200, user("student"));
      return json(401, { error: { code: "unauthorized", message: "expired" } });
    });
    mount("/");
    expect(await screen.findByText(/session expired/i)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("heading", { name: "Sign in" })).toBeInTheDocument());
  });
});
