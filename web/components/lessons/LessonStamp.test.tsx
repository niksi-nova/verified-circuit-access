import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LessonStamp } from "./LessonStamp";

afterEach(cleanup);

describe("LessonStamp", () => {
  it("shows 'Not yet checked by a teacher' when review is incomplete", () => {
    render(
      <LessonStamp review={{ english_reviewed_by: null, kannada_reviewed_by: null, figure_matched_by: null }} />,
    );
    expect(screen.getByText("Prepared lesson")).toBeInTheDocument();
    expect(screen.getByText("Not yet checked by a teacher")).toBeInTheDocument();
    expect(screen.queryByText(/Checked by/)).not.toBeInTheDocument();
  });

  it("still shows 'Not yet checked' when only one language is reviewed", () => {
    render(
      <LessonStamp review={{ english_reviewed_by: "Mrs. Rao", kannada_reviewed_by: null, figure_matched_by: null }} />,
    );
    expect(screen.getByText("Not yet checked by a teacher")).toBeInTheDocument();
  });

  it("shows 'Checked by <name>' and nothing more once both languages are reviewed", () => {
    render(
      <LessonStamp
        review={{ english_reviewed_by: "Mrs. Rao", kannada_reviewed_by: "Mr. Hegde", figure_matched_by: "Mrs. Rao" }}
      />,
    );
    expect(screen.getByText("Checked by Mrs. Rao")).toBeInTheDocument();
    expect(screen.queryByText("Not yet checked by a teacher")).not.toBeInTheDocument();
  });

  it("never uses circuit-pipeline wording", () => {
    render(
      <LessonStamp review={{ english_reviewed_by: null, kannada_reviewed_by: null, figure_matched_by: null }} />,
    );
    expect(screen.queryByText(/Machine-read/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Teacher-confirmed/)).not.toBeInTheDocument();
  });
});
