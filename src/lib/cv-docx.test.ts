import { describe, it, expect } from "vitest";
import { buildCvDocxBuffer } from "./cv-docx";

describe("buildCvDocxBuffer", () => {
  it("produces a non-empty docx (zip) buffer", async () => {
    const buf = await buildCvDocxBuffer();
    expect(buf.length).toBeGreaterThan(1000);
    // .docx is a zip; first two bytes are "PK"
    expect(buf.subarray(0, 2).toString("latin1")).toBe("PK");
  });
});
