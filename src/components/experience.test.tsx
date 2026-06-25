import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Experience } from "./experience";

describe("Experience", () => {
  it("renders companies, roles, and bullets", () => {
    render(<Experience />);
    expect(screen.getByText("Psynth")).toBeInTheDocument();
    expect(screen.getByText((content) => content.includes("Founding Engineer"))).toBeInTheDocument();
    expect(screen.getByText(/HTML→DOCX export pipelines/)).toBeInTheDocument();
  });

  it("renders a per-role tech line", () => {
    render(<Experience />);
    expect(screen.getByText((content) => content.includes("ProseMirror") && content.includes("Terraform"))).toBeInTheDocument();
  });
});
