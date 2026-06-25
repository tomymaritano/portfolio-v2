import { describe, it, expect } from "vitest";
import { resume } from "./resume";

describe("resume data", () => {
  it("uses the Fullstack Product Engineer title", () => {
    expect(resume.profile.title).toBe("Fullstack Product Engineer");
  });
  it("every skill group is non-empty", () => {
    for (const [group, items] of Object.entries(resume.skills)) {
      expect(items.length, group).toBeGreaterThan(0);
    }
  });
  it("includes the corrected stack additions", () => {
    expect(resume.skills["Frontend"]).toContain("Vite");
    expect(resume.skills["Backend"]).toContain("Hono");
    expect(resume.skills["Backend"]).toContain("Fastify");
    expect(Object.keys(resume.skills)).toContain("Testing");
  });
  it("every experience entry has at least one bullet", () => {
    for (const job of resume.experience) {
      expect(job.bullets.length, job.company).toBeGreaterThan(0);
    }
  });
});
