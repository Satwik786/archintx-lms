import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Segments } from "../components/ui";
import { embedUrl } from "../pages/Lesson";
import { validatePassword } from "../pages/AuthPages";

describe("Segments", () => {
  it("renders one segment per lesson and exposes progress to assistive tech", () => {
    const { container } = render(<Segments total={5} done={2} label="Python" />);
    const bar = screen.getByRole("progressbar", { name: "Python" });
    expect(bar).toHaveAttribute("aria-valuenow", "40");
    expect(container.querySelectorAll("[role=progressbar] > span")).toHaveLength(5);
    expect(container.querySelectorAll(".bg-brand")).toHaveLength(2);
  });
  it("handles empty courses", () => {
    render(<Segments total={0} done={0} />);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
  });
});

describe("helpers", () => {
  it("converts YouTube links to embeds and ignores others", () => {
    expect(embedUrl("https://www.youtube.com/watch?v=abc")).toBe("https://www.youtube.com/embed/abc");
    expect(embedUrl("https://youtu.be/abc")).toBe("https://www.youtube.com/embed/abc");
    expect(embedUrl("https://example.com/x")).toBeNull();
  });
  it("validates passwords like the backend", () => {
    expect(validatePassword("short1")).toMatch(/8 characters/);
    expect(validatePassword("nodigitshere")).toMatch(/letter and one number/);
    expect(validatePassword("Good1234")).toBe("");
  });
});
