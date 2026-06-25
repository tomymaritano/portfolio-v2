import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Readme } from "./readme";

describe("Readme", () => {
  it("renders markdown including GFM tables", () => {
    const md = "# Title\n\nSome **text**.\n\n| a | b |\n|---|---|\n| 1 | 2 |\n";
    render(<Readme markdown={md} owner="tomymaritano" repo="x" branch="main" />);
    expect(screen.getByRole("heading", { name: "Title" })).toBeInTheDocument();
    expect(screen.getByRole("table")).toBeInTheDocument();
  });
});
