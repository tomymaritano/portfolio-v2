# GitHub-backed Projects Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace MDX projects with a GitHub-backed `/projects` that mirrors the user's pinned repos and renders each repo's README on-site.

**Architecture:** One server-only data module (`src/lib/github-repos.ts`) fetches pinned repos via GitHub GraphQL and READMEs via REST, with pure exported mappers. `/projects` (grid), `/projects/[slug]` (README), and the home `SelectedWork` consume it. ISR (`revalidate = 3600`). The MDX `projects` collection is removed once all consumers are migrated.

**Tech Stack:** Next.js 16 (App Router, RSC), TypeScript, Tailwind v4, Vitest, GitHub GraphQL + REST, new deps `react-markdown` + `remark-gfm`.

## Global Constraints

- Lowercase new filenames (Vercel build is case-sensitive).
- No new `.module.css`; Tailwind v4 only; reuse editorial tokens (`--accent`, `font-serif`/`font-mono`, `max-w-[720px]`, the card/list classes already used in `ProjectsClient`/`SelectedWork`).
- EN only.
- `GITHUB_TOKEN` is read from `process.env`; absence must degrade gracefully (no throw, no build failure). `GH_USERNAME` falls back to `"tomymaritano"`.
- All GitHub network functions return `[]`/`null` on any error — never throw.
- `react-markdown` must NOT render raw HTML (default behavior — do not add `rehype-raw`).
- ISR: every GitHub-reading route sets `export const revalidate = 3600`.
- Tests: `npm run test:run`; typecheck `npx tsc --noEmit`; build `npm run build`.
- After deleting route/collection content, run `rm -rf .next` before `npm run build`.
- Build green after every task: the `projects` MDX collection is deleted only in Task 4, after Tasks 2–3 stop importing `allProjects` from the projects routes and Task 4 removes the home import.

---

### Task 1: GitHub data layer (`github-repos.ts`)

**Files:**
- Create: `src/lib/github-repos.ts`
- Test: `src/lib/github-repos.test.ts`

**Interfaces:**
- Produces:
  - `interface RepoCard { slug: string; name: string; description: string; url: string; stars: number; language: string | null; languageColor: string | null; topics: string[]; pushedAt: string }`
  - `interface RepoDetail extends RepoCard { owner: string; defaultBranch: string; homepageUrl: string | null }`
  - `mapPinnedNode(node: unknown): RepoCard` — pure mapper from a GraphQL pinned node.
  - `makeUrlTransform(owner: string, repo: string, branch: string): (url: string, key?: string) => string` — pure; rewrites relative URLs (images → `raw.githubusercontent.com`, links → `github.com/.../blob/...`), leaves absolute URLs and anchors untouched.
  - `getPinnedRepos(): Promise<RepoCard[]>`, `getRepoDetail(slug: string): Promise<RepoDetail | null>`, `getReadme(owner: string, repo: string, branch: string): Promise<string | null>`.

- [ ] **Step 1: Write the failing test**

```ts
// src/lib/github-repos.test.ts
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
});

describe("getPinnedRepos", () => {
  afterEach(() => { vi.unstubAllEnvs(); });
  it("returns [] when no token is set", async () => {
    vi.stubEnv("GITHUB_TOKEN", "");
    await expect(getPinnedRepos()).resolves.toEqual([]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test:run -- src/lib/github-repos.test.ts`
Expected: FAIL — cannot find `./github-repos`.

- [ ] **Step 3: Implement `src/lib/github-repos.ts`**

```ts
import "server-only";

export interface RepoCard {
  slug: string;
  name: string;
  description: string;
  url: string;
  stars: number;
  language: string | null;
  languageColor: string | null;
  topics: string[];
  pushedAt: string;
}

export interface RepoDetail extends RepoCard {
  owner: string;
  defaultBranch: string;
  homepageUrl: string | null;
}

const GH_USERNAME = process.env.GH_USERNAME || "tomymaritano";
const REVALIDATE = 3600;

interface PinnedNode {
  name?: string;
  description?: string | null;
  url?: string;
  stargazerCount?: number;
  primaryLanguage?: { name?: string; color?: string } | null;
  repositoryTopics?: { nodes?: Array<{ topic?: { name?: string } }> } | null;
  pushedAt?: string;
  defaultBranchRef?: { name?: string } | null;
  homepageUrl?: string | null;
}

export function mapPinnedNode(node: unknown): RepoCard {
  const n = (node ?? {}) as PinnedNode;
  return {
    slug: n.name ?? "",
    name: n.name ?? "",
    description: n.description ?? "",
    url: n.url ?? "",
    stars: n.stargazerCount ?? 0,
    language: n.primaryLanguage?.name ?? null,
    languageColor: n.primaryLanguage?.color ?? null,
    topics: (n.repositoryTopics?.nodes ?? [])
      .map((t) => t.topic?.name)
      .filter((x): x is string => Boolean(x)),
    pushedAt: n.pushedAt ?? "",
  };
}

export function makeUrlTransform(owner: string, repo: string, branch: string) {
  return (url: string, key?: string): string => {
    if (!url || /^(https?:|mailto:|#|data:)/.test(url)) return url;
    const clean = url.replace(/^\.\//, "").replace(/^\//, "");
    return key === "src"
      ? `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${clean}`
      : `https://github.com/${owner}/${repo}/blob/${branch}/${clean}`;
  };
}

const PINNED_QUERY = `
query($login: String!) {
  user(login: $login) {
    pinnedItems(first: 6, types: [REPOSITORY]) {
      nodes {
        ... on Repository {
          name description url stargazerCount homepageUrl pushedAt
          defaultBranchRef { name }
          primaryLanguage { name color }
          repositoryTopics(first: 10) { nodes { topic { name } } }
        }
      }
    }
  }
}`;

async function fetchPinnedNodes(): Promise<PinnedNode[]> {
  const token = process.env.GITHUB_TOKEN;
  if (!token) return [];
  try {
    const res = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query: PINNED_QUERY, variables: { login: GH_USERNAME } }),
      next: { revalidate: REVALIDATE },
    });
    if (!res.ok) return [];
    const json = (await res.json()) as {
      data?: { user?: { pinnedItems?: { nodes?: PinnedNode[] } } };
    };
    return json.data?.user?.pinnedItems?.nodes ?? [];
  } catch {
    return [];
  }
}

export async function getPinnedRepos(): Promise<RepoCard[]> {
  const nodes = await fetchPinnedNodes();
  return nodes.filter((n) => n.name).map(mapPinnedNode);
}

export async function getRepoDetail(slug: string): Promise<RepoDetail | null> {
  const nodes = await fetchPinnedNodes();
  const node = nodes.find((n) => n.name === slug);
  if (!node) return null;
  return {
    ...mapPinnedNode(node),
    owner: GH_USERNAME,
    defaultBranch: node.defaultBranchRef?.name ?? "main",
    homepageUrl: node.homepageUrl ?? null,
  };
}

export async function getReadme(owner: string, repo: string): Promise<string | null> {
  const token = process.env.GITHUB_TOKEN;
  try {
    const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/readme`, {
      headers: {
        Accept: "application/vnd.github.raw+json",
        ...(token ? { Authorization: `bearer ${token}` } : {}),
      },
      next: { revalidate: REVALIDATE },
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test:run -- src/lib/github-repos.test.ts`
Expected: PASS (all cases).

- [ ] **Step 5: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors. (`server-only` is already transitively available in Next 16; if the import errors, `npm i -D server-only` and re-run — Next ships it, so this should not be needed.)

- [ ] **Step 6: Commit**

```bash
git add src/lib/github-repos.ts src/lib/github-repos.test.ts
git commit -m "feat(projects): add GitHub pinned-repos + README data layer"
```

---

### Task 2: README component + `/projects/[slug]` detail

**Files:**
- Create: `src/components/readme.tsx`
- Modify: `src/app/projects/[slug]/page.tsx` (full rewrite)
- Test: `src/components/readme.test.tsx`
- Install: `react-markdown`, `remark-gfm`

**Interfaces:**
- Consumes: `getRepoDetail`, `getReadme`, `makeUrlTransform`, `RepoDetail` (Task 1).
- Produces: `Readme({ markdown, owner, repo, branch }: { markdown: string; owner: string; repo: string; branch: string }): JSX.Element`.

- [ ] **Step 1: Install dependencies**

Run: `npm install react-markdown remark-gfm`
Expected: both added to `dependencies`.

- [ ] **Step 2: Write the failing test**

```tsx
// src/components/readme.test.tsx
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
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npm run test:run -- src/components/readme.test.tsx`
Expected: FAIL — cannot find `./readme`.

- [ ] **Step 4: Implement `src/components/readme.tsx`**

```tsx
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { makeUrlTransform } from "@/lib/github-repos";

export function Readme({
  markdown,
  owner,
  repo,
  branch,
}: {
  markdown: string;
  owner: string;
  repo: string;
  branch: string;
}) {
  const urlTransform = makeUrlTransform(owner, repo, branch);
  return (
    <article className="prose">
      <ReactMarkdown remarkPlugins={[remarkGfm]} urlTransform={urlTransform}>
        {markdown}
      </ReactMarkdown>
    </article>
  );
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npm run test:run -- src/components/readme.test.tsx`
Expected: PASS.

- [ ] **Step 6: Rewrite `src/app/projects/[slug]/page.tsx`**

```tsx
import { notFound } from "next/navigation";
import Link from "next/link";
import { getPinnedRepos, getRepoDetail, getReadme } from "@/lib/github-repos";
import { Readme } from "@/components/readme";

export const revalidate = 3600;
export const dynamicParams = false;

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const repos = await getPinnedRepos();
  return repos.map((r) => ({ slug: r.slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const repo = await getRepoDetail(slug);
  if (!repo) return { title: "Project Not Found" };
  return { title: `${repo.name} | Tomás Maritano`, description: repo.description };
}

export default async function ProjectPage({ params }: Props) {
  const { slug } = await params;
  const repo = await getRepoDetail(slug);
  if (!repo) notFound();

  const readme = await getReadme(repo.owner, repo.slug);

  return (
    <main className="mx-auto min-h-screen max-w-[720px] px-5 pt-12 pb-24 md:px-8">
      <Link
        href="/projects"
        className="mb-10 inline-block font-mono text-[0.75rem] tracking-[0.02em] text-(--text-subtle) transition-colors hover:text-foreground"
      >
        &larr; Back to projects
      </Link>

      <header className="mb-10 border-b border-border pb-6">
        <h1 className="font-serif text-[1.625rem] font-normal leading-[1.2] tracking-[-0.02em] text-foreground sm:text-[2rem]">
          {repo.name}
        </h1>
        {repo.description && (
          <p className="mb-4 mt-3 font-serif text-[1.0625rem] leading-[1.5] text-muted-foreground">
            {repo.description}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3 font-mono text-[0.6875rem] uppercase tracking-[0.06em] text-(--text-subtle)">
          {repo.language && <span>{repo.language}</span>}
          <span>★ {repo.stars}</span>
          <a href={repo.url} target="_blank" rel="noopener noreferrer" className="hover:text-foreground">
            View on GitHub
          </a>
          {repo.homepageUrl && (
            <a href={repo.homepageUrl} target="_blank" rel="noopener noreferrer" className="hover:text-foreground">
              Live
            </a>
          )}
        </div>
        {repo.topics.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {repo.topics.map((topic) => (
              <span
                key={topic}
                className="rounded-[var(--radius-sm)] border border-border px-2 py-0.5 font-mono text-[0.625rem] uppercase tracking-[0.04em] text-muted-foreground"
              >
                {topic}
              </span>
            ))}
          </div>
        )}
      </header>

      {readme ? (
        <Readme markdown={readme} owner={repo.owner} repo={repo.slug} branch={repo.defaultBranch} />
      ) : (
        <p className="m-0 font-serif italic text-muted-foreground">
          No README found.{" "}
          <a href={repo.url} target="_blank" rel="noopener noreferrer" className="underline">
            View on GitHub
          </a>
          .
        </p>
      )}
    </main>
  );
}
```

- [ ] **Step 7: Typecheck + build gate**

Run: `npx tsc --noEmit && npm run build`
Expected: clean. (`allProjects` still exists and is still imported by `/projects/page.tsx` and home — untouched here — so the build stays green.)

- [ ] **Step 8: Commit**

```bash
git add src/components/readme.tsx src/components/readme.test.tsx "src/app/projects/[slug]/page.tsx" package.json package-lock.json
git commit -m "feat(projects): render repo README on the detail page"
```

---

### Task 3: `/projects` list (repos grid)

**Files:**
- Create: `src/components/repos-grid.tsx`
- Modify: `src/app/projects/page.tsx` (full rewrite)
- Delete: `src/app/projects/ProjectsClient.tsx`
- Test: `src/components/repos-grid.test.tsx`

**Interfaces:**
- Consumes: `getPinnedRepos`, `RepoCard` (Task 1).
- Produces: `ReposGrid({ repos }: { repos: RepoCard[] }): JSX.Element`.

- [ ] **Step 1: Write the failing test**

```tsx
// src/components/repos-grid.test.tsx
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test:run -- src/components/repos-grid.test.tsx`
Expected: FAIL — cannot find `./repos-grid`.

- [ ] **Step 3: Implement `src/components/repos-grid.tsx`**

```tsx
import Link from "next/link";
import { siteConfig } from "@/config/site";
import type { RepoCard } from "@/lib/github-repos";

export function ReposGrid({ repos }: { repos: RepoCard[] }) {
  if (repos.length === 0) {
    return (
      <p className="m-0 py-8 font-serif italic text-muted-foreground">
        Projects are loading from GitHub. In the meantime, see{" "}
        <a href={siteConfig.social.github} target="_blank" rel="noopener noreferrer" className="underline">
          github.com/{siteConfig.social.github.split("/").pop()}
        </a>
        .
      </p>
    );
  }

  return (
    <ul className="m-0 list-none p-0">
      {repos.map((repo) => (
        <li key={repo.slug} className="border-b border-border last:border-0">
          <Link
            href={`/projects/${repo.slug}`}
            className="group grid grid-cols-1 items-baseline gap-1 py-3.5 text-foreground sm:grid-cols-[160px_1fr_auto] sm:gap-4"
          >
            <span className="font-sans text-[0.9375rem] font-medium text-foreground decoration-(--text-subtle) decoration-1 underline-offset-[0.25em] group-hover:underline">
              {repo.name}
            </span>
            <span className="font-serif text-[0.9375rem] leading-[1.45] text-muted-foreground">
              {repo.description}
            </span>
            <span className="flex items-center gap-2 whitespace-nowrap self-start font-mono text-[0.625rem] uppercase tracking-[0.06em] text-(--text-subtle) sm:self-baseline">
              {repo.language && (
                <span className="inline-flex items-center gap-1">
                  {repo.languageColor && (
                    <span
                      aria-hidden
                      className="inline-block size-2 rounded-full"
                      style={{ backgroundColor: repo.languageColor }}
                    />
                  )}
                  {repo.language}
                </span>
              )}
              <span>★ {repo.stars}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test:run -- src/components/repos-grid.test.tsx`
Expected: PASS (both cases).

- [ ] **Step 5: Rewrite `src/app/projects/page.tsx`**

```tsx
import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { getPinnedRepos } from "@/lib/github-repos";
import { ReposGrid } from "@/components/repos-grid";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Projects",
  description: "Things I've built, shipped, and experimented with.",
};

export default async function ProjectsPage() {
  const repos = await getPinnedRepos();
  return (
    <main className="mx-auto min-h-[calc(100vh-80px)] max-w-[720px] px-5 pt-12 pb-24 md:px-8">
      <PageHeader title="Projects" subtitle="Things I've built, shipped, and experimented with." />
      <ReposGrid repos={repos} />
    </main>
  );
}
```

- [ ] **Step 6: Delete the obsolete client component**

```bash
git rm src/app/projects/ProjectsClient.tsx
```

- [ ] **Step 7: Typecheck + build gate**

Run: `npx tsc --noEmit && npm run build`
Expected: clean. (`allProjects` is still imported only by home `src/app/page.tsx` — untouched here — so the build stays green.)

- [ ] **Step 8: Commit**

```bash
git add src/components/repos-grid.tsx src/components/repos-grid.test.tsx src/app/projects/page.tsx
git commit -m "feat(projects): list pinned repos at /projects, drop ProjectsClient"
```

---

### Task 4: Home `SelectedWork` → pinned + delete MDX projects collection

**Files:**
- Modify: `src/components/home/SelectedWork.tsx`
- Modify: `src/app/page.tsx`
- Modify: `content-collections.ts` (remove `projects` collection + `projectSchema`)
- Delete: `src/content/projects/` (all `*.mdx`)
- Test: `src/components/home/SelectedWork.test.tsx`

**Interfaces:**
- Consumes: `getPinnedRepos`, `RepoCard` (Task 1).
- Produces: `SelectedWork({ repos, limit }: { repos: Pick<RepoCard, "slug" | "name" | "description">[]; limit?: number })`.

- [ ] **Step 1: Write the failing test**

```tsx
// src/components/home/SelectedWork.test.tsx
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test:run -- src/components/home/SelectedWork.test.tsx`
Expected: FAIL — the current `SelectedWork` expects `projects` with `tagline`/`status`, so `repos`/`description` rendering and the `limit` filter behavior won't match.

- [ ] **Step 3: Rewrite `src/components/home/SelectedWork.tsx`**

```tsx
import Link from "next/link";

interface SelectedRepo {
  slug: string;
  name: string;
  description: string;
}

export function SelectedWork({ repos, limit = 3 }: { repos: SelectedRepo[]; limit?: number }) {
  const featured = repos.slice(0, limit);

  return (
    <section className="mb-16">
      <header className="mb-6 flex items-baseline justify-between border-b border-border pb-3">
        <h2 className="m-0 font-mono text-[0.6875rem] font-medium uppercase tracking-[0.1em] text-muted-foreground">
          Selected work
        </h2>
        <Link
          href="/projects"
          className="font-mono text-[0.6875rem] tracking-[0.05em] text-(--text-subtle) transition-colors hover:text-foreground"
        >
          all projects &rarr;
        </Link>
      </header>

      <ul className="m-0 list-none p-0">
        {featured.map((repo) => (
          <li key={repo.slug} className="border-b border-border last:border-0">
            <Link
              href={`/projects/${repo.slug}`}
              className="group grid grid-cols-1 items-baseline gap-1 py-3.5 text-foreground sm:grid-cols-[140px_1fr] sm:gap-4"
            >
              <span className="font-sans text-[0.9375rem] font-medium text-foreground decoration-(--text-subtle) decoration-1 underline-offset-[0.25em] group-hover:underline">
                {repo.name}
              </span>
              <span className="font-serif text-[0.9375rem] leading-[1.45] text-muted-foreground">
                {repo.description}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test:run -- src/components/home/SelectedWork.test.tsx`
Expected: PASS.

- [ ] **Step 5: Update `src/app/page.tsx`** — remove `allProjects`, feed `SelectedWork` from pinned repos

Replace the `allProjects` import and the `featured`/`projectsToShow` blocks. The new file:

```tsx
import { allPosts, allLogs } from "content-collections";
import { IdentityBlock } from "@/components/home/IdentityBlock";
import { WritingList } from "@/components/home/WritingList";
import { LogGlimpse } from "@/components/home/LogGlimpse";
import { SelectedWork } from "@/components/home/SelectedWork";
import { getPinnedRepos } from "@/lib/github-repos";

export const revalidate = 3600;

export default async function Home() {
  const posts = allPosts
    .filter((post) => post.published)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .map((post) => ({ slug: post.slug, title: post.title, date: post.date }));

  const logs = [...allLogs]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((log) => ({ date: log.date, summary: log.summary }));

  const repos = (await getPinnedRepos()).map((r) => ({
    slug: r.slug,
    name: r.name,
    description: r.description,
  }));

  return (
    <main className="mx-auto min-h-[calc(100vh-80px)] max-w-[720px] px-5 pt-12 pb-24 md:px-8">
      <IdentityBlock />
      <WritingList posts={posts} />
      <LogGlimpse entries={logs} />
      <SelectedWork repos={repos} />
    </main>
  );
}
```

- [ ] **Step 6: Remove the `projects` collection from `content-collections.ts`**

Delete the `projectSchema` declaration (lines ~6–16) and the `projects` collection block (lines ~39–53), and remove `projects` from the `collections: [...]` array in the default export so it reads `collections: [posts, logs]`.

- [ ] **Step 7: Delete the MDX project content**

```bash
git rm -r src/content/projects
```

- [ ] **Step 8: Clear cache, typecheck, test, build**

Run: `rm -rf .next && npx tsc --noEmit && npm run test:run && npm run build`
Expected: typecheck clean (no remaining `allProjects` references), all tests pass, build succeeds. Confirm `/projects` and `/projects/[slug]` are emitted (dynamic with ISR) and the home renders `Selected work` from repos (empty list locally without a token is acceptable).

- [ ] **Step 9: Commit**

```bash
git add src/components/home/SelectedWork.tsx src/components/home/SelectedWork.test.tsx src/app/page.tsx content-collections.ts
git commit -m "feat(projects): drive home Selected Work from pinned repos; remove MDX projects collection"
```

---

## Final verification

- [ ] `npm run test:run` — all suites pass.
- [ ] `rm -rf .next && npm run build` — clean build; no `allProjects` references remain (`grep -r allProjects src` returns nothing).
- [ ] Manual (with `GITHUB_TOKEN` set locally in `.env`): `/projects` lists pinned repos; `/projects/<repo>` renders its README with working relative images/links; home `Selected work` shows top 3 pinned. Without a token: graceful empty states, no crash.
- [ ] Reminder to user: set `GITHUB_TOKEN` in Vercel for production.

---

## Self-review (completed)

- **Spec coverage:** data layer → Task 1; README detail → Task 2; list/grid + ProjectsClient deletion → Task 3; home SelectedWork + MDX collection/content/schema deletion → Task 4. Setup note (Vercel token) surfaced in final verification. All spec sections mapped.
- **Placeholder scan:** no TBD/TODO; every code step is concrete.
- **Type consistency:** `RepoCard`/`RepoDetail`, `mapPinnedNode`, `makeUrlTransform`, `getPinnedRepos`/`getRepoDetail`/`getReadme`, `Readme`, `ReposGrid`, `SelectedWork` props are consistent across producer/consumer tasks. The spec's `rewriteReadmeUrls(markdown,...)` is implemented as `makeUrlTransform(owner,repo,branch)` + react-markdown `urlTransform` — a justified refinement (renders without a brittle markdown-string rewrite) that satisfies the same requirement (relative URLs resolve correctly).
- **Build-green ordering:** `allProjects` consumers are migrated in Tasks 2–3 (projects routes) and Task 4 (home) before the collection is deleted in Task 4 — every task builds.
