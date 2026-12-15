import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { getLesson } from "@/lib/lessons/data";
import { LessonReader } from "./LessonReader";

afterEach(cleanup);

describe("LessonReader", () => {
  const lesson = getLesson("easy-01-basic-closed-circuit")!;

  it("has real figure_issues in its fixture (sanity check for the test below)", () => {
    expect(lesson.figure_issues.length).toBeGreaterThan(0);
  });

  it("never renders figure_issues or figure_ref in the student UI", () => {
    const { container } = render(<LessonReader lesson={lesson} />);
    const text = container.textContent ?? "";
    for (const issue of lesson.figure_issues) {
      expect(text).not.toContain(issue);
    }
    expect(text).not.toContain(lesson.figure_ref);
    expect(text.toLowerCase()).not.toContain("figure_ref");
  });

  it("shows every part name exactly as authored in parts[]", () => {
    render(<LessonReader lesson={lesson} />);
    // "Main blocks" tab lists every part name verbatim.
    for (const part of lesson.parts) {
      expect(screen.getAllByText(new RegExp(part.name.en, "i")).length).toBeGreaterThan(0);
    }
  });

  it("never shows circuit-pipeline trust wording", () => {
    const { container } = render(<LessonReader lesson={lesson} />);
    const text = container.textContent ?? "";
    expect(text).not.toContain("Machine-read");
    expect(text).not.toContain("Teacher-confirmed");
  });

  it("does not reveal the check answer before it is requested", () => {
    render(<LessonReader lesson={lesson} />);
    expect(screen.queryByText(lesson.check.a.en)).not.toBeInTheDocument();
  });
});
