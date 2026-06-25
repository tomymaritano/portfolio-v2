import { describe, it, expect } from "vitest";
import { buildCvPdfBuffer } from "./cv-pdf";

describe("buildCvPdfBuffer", () => {
  it("produces a non-empty PDF buffer", async () => {
    const buf = await buildCvPdfBuffer();
    expect(buf.length).toBeGreaterThan(1000);
    expect(buf.subarray(0, 4).toString("latin1")).toBe("%PDF");
  });
});
