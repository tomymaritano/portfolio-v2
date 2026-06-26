import { describe, it, expect, vi, afterEach } from "vitest";
import { mapPinnedNode, makeUrlTransform, getPinnedRepos } from "./github-repos";

const NODE = {
  name: "criterionx",
  description: "Decision engine",
  url: "https://github.com/tomymaritano/criterionx",
  stargazerCount: 12,
  primaryLanguage: { name: "TypeScript", color: "#3178c6" },
  repositoryTopics: { nodes: [{ topic: { name: "typescript" } }, { topic: { name: "rules-engine" } }] },
  pushedAt: "2026-06-01T10:00:00Z",
};

describe("mapPinnedNode", () => {
  it("maps a GraphQL node to a RepoCard", () => {
    const card = mapPinnedNode(NODE);
    expect(card).toEqual({
      slug: "criterionx",
      name: "criterionx",
      description: "Decision engine",
      url: "https://github.com/tomymaritano/criterionx",
      stars: 12,
      language: "TypeScript",
      languageColor: "#3178c6",
      topics: ["typescript", "rules-engine"],
      pushedAt: "2026-06-01T10:00:00Z",
    });
  });
  it("tolerates missing description/language/topics", () => {
    const card = mapPinnedNode({ name: "x", url: "u", stargazerCount: 0, pushedAt: "t" });
    expect(card.description).toBe("");
    expect(card.language).toBeNull();
    expect(card.languageColor).toBeNull();
    expect(card.topics).toEqual([]);
  });
});

describe("makeUrlTransform", () => {
  const t = makeUrlTransform("tomymaritano", "criterionx", "main");
  it("rewrites a relative image to raw.githubusercontent", () => {
    expect(t("./docs/diagram.png", "src")).toBe(
      "https://raw.githubusercontent.com/tomymaritano/criterionx/main/docs/diagram.png",
    );
  });
  it("rewrites a relative link to the github blob view", () => {
    expect(t("CONTRIBUTING.md", "href")).toBe(
      "https://github.com/tomymaritano/criterionx/blob/main/CONTRIBUTING.md",
    );
  });
  it("leaves absolute URLs and anchors untouched", () => {
    expect(t("https://example.com", "href")).toBe("https://example.com");
    expect(t("#section", "href")).toBe("#section");
  });
  it("leaves protocol-relative URLs untouched", () => {
    expect(t("//cdn.example.com/x.png", "src")).toBe("//cdn.example.com/x.png");
  });
});

describe("getPinnedRepos", () => {
  afterEach(() => { vi.unstubAllEnvs(); });
  it("returns [] when no token is set", async () => {
    vi.stubEnv("GITHUB_TOKEN", "");
    await expect(getPinnedRepos()).resolves.toEqual([]);
  });
});
