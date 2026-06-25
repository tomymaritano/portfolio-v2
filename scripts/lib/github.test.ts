import { describe, it, expect } from "vitest";
import { isEligibleRepo } from "./github";

describe("isEligibleRepo", () => {
  it("keeps an org repo the user collaborates on", () => {
    expect(isEligibleRepo({ owner: { login: "some-org" }, fork: false, archived: false })).toBe(true);
  });
  it("keeps an owned repo", () => {
    expect(isEligibleRepo({ owner: { login: "tomymaritano" }, fork: false, archived: false })).toBe(true);
  });
  it("drops archived repos", () => {
    expect(isEligibleRepo({ owner: { login: "tomymaritano" }, fork: false, archived: true })).toBe(false);
  });
  it("drops forks", () => {
    expect(isEligibleRepo({ owner: { login: "tomymaritano" }, fork: true, archived: false })).toBe(false);
  });
});
