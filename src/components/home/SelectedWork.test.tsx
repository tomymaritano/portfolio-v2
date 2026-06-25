import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { SelectedWork } from "./SelectedWork";

const REPOS = [
  { slug: "criterionx", name: "criterionx", description: "Decision engine" },
  { slug: "readied", name: "readied", description: "Offline-first notes" },
  { slug: "dolar-gaucho", name: "dolar-gaucho", description: "Macro dashboard" },
  { slug: "extra", name: "extra", description: "Should be hidden" },
];

describe("SelectedWork", () => {
  it("renders up to `limit` repos linking to detail pages", () => {
    render(<SelectedWork repos={REPOS} limit={3} />);
    expect(screen.getByRole("link", { name: /criterionx/i })).toHaveAttribute("href", "/projects/criterionx");
    expect(screen.getByText("Offline-first notes")).toBeInTheDocument();
    expect(screen.queryByText("Should be hidden")).not.toBeInTheDocument();
  });
});
