import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ReposGrid } from "./repos-grid";

const REPOS = [
  { slug: "criterionx", name: "criterionx", description: "Decision engine", url: "https://github.com/x/criterionx", stars: 12, language: "TypeScript", languageColor: "#3178c6", topics: ["rules"], pushedAt: "2026-06-01T10:00:00Z" },
];

describe("ReposGrid", () => {
  it("renders a repo card linking to its detail page", () => {
    render(<ReposGrid repos={REPOS} />);
    expect(screen.getByText("criterionx")).toBeInTheDocument();
    expect(screen.getByText("Decision engine")).toBeInTheDocument();
    expect(screen.getByText("TypeScript")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /criterionx/i })).toHaveAttribute("href", "/projects/criterionx");
  });
  it("renders an empty state when there are no repos", () => {
    render(<ReposGrid repos={[]} />);
    expect(screen.getByText(/github\.com/i)).toBeInTheDocument();
  });
});
