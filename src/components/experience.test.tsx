import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Experience } from "./experience";

describe("Experience", () => {
  it("renders companies, roles, and bullets", () => {
    render(<Experience />);
    expect(screen.getByText("Psynth")).toBeInTheDocument();
    expect(screen.getByText((content, element) => content.includes("Founding Frontend Engineer"))).toBeInTheDocument();
    expect(screen.getByText(/HTML→DOCX export pipelines/)).toBeInTheDocument();
  });
});
