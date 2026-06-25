import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Skills } from "./skills";

describe("Skills", () => {
  it("renders group headings and skills", () => {
    render(<Skills />);
    expect(screen.getByText("AI & LLM Systems")).toBeInTheDocument();
    expect(screen.getByText("LiteLLM")).toBeInTheDocument();
    expect(screen.getByText("Vite")).toBeInTheDocument();
  });
});
