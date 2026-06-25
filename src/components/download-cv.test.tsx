import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { DownloadCv } from "./download-cv";

describe("DownloadCv", () => {
  it("links to both CV formats", () => {
    render(<DownloadCv />);
    expect(screen.getByRole("link", { name: /pdf/i })).toHaveAttribute("href", "/cv/pdf");
    expect(screen.getByRole("link", { name: /docx/i })).toHaveAttribute("href", "/cv/docx");
  });
});
