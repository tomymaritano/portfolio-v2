# Portfolio Repositioning + CV Download + Daily-Logs Fix — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reposition the portfolio as a "Fullstack Product Engineer" hiring surface, add a CV download (.docx + .pdf) generated from one data source, and fix the daily-logs pipeline that has never produced an automated entry.

**Architecture:** A single typed data module (`src/config/resume.ts`) is the source of truth for skills, experience, education, and languages. The site renders it via new `skills.tsx` / `experience.tsx` components; two Node route handlers (`/cv/docx`, `/cv/pdf`) generate downloads from the same module. The logs fix is an isolated change to two script libs plus an operational backfill.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind v4, shadcn/ui, content-collections (MDX), Vitest, `@anthropic-ai/sdk`, `@octokit/rest`, new deps `docx` + `@react-pdf/renderer`.

## Global Constraints

- New component/route filenames **lowercase** (Vercel build is case-sensitive).
- No new `.module.css`; Tailwind v4 only, tokens live in `src/styles/globals.css` `@theme`.
- EN only (no i18n).
- Editorial "paper-and-ink" system: reuse `--accent`, `font-serif`/`font-mono`, `max-w-[720px]` container, mono-uppercase section headings (see `src/app/about/page.tsx:19-23` for the exact `sectionHeading` / `proseBody` class strings).
- Run `npm run test:run` for tests; `npm run build` for the build gate.
- `rm -rf .next` before build only if route folders get renamed (not expected here).
- Commit after every task. Conventional-commit messages.

---

## GROUP A — Daily-logs fix (independent; ship first)

### Task 1: Fix the blocking Claude request bug

**Files:**
- Modify: `scripts/lib/llm.ts:17` (stale default), `scripts/lib/llm.ts:212-238` (the stream call)
- Test: `scripts/lib/llm.test.ts` (create)

**Root cause:** `generateWithClaude` sends `thinking: { type: "adaptive" }` and `output_config: { effort: "low" }`, which `claude-haiku-4-5-20251001` rejects with `400 invalid_request_error: "adaptive thinking is not supported on this model"`. Every active day fails. We extract the request-params builder into a pure function so it's testable, and drop the unsupported params.

**Interfaces:**
- Produces: `buildClaudeRequest(model: string, systemPrompt: string, userContent: string): Anthropic.MessageStreamParams` — used only inside `generateWithClaude`.

- [ ] **Step 1: Write the failing test**

```ts
// scripts/lib/llm.test.ts
import { describe, it, expect } from "vitest";
import { buildClaudeRequest } from "./llm";

describe("buildClaudeRequest", () => {
  const req = buildClaudeRequest("claude-haiku-4-5-20251001", "SYS", "USER");

  it("does not send unsupported thinking/output_config params", () => {
    expect("thinking" in req).toBe(false);
    expect("output_config" in req).toBe(false);
  });

  it("sends the model, system prompt, and user content", () => {
    expect(req.model).toBe("claude-haiku-4-5-20251001");
    expect(req.system?.[0]?.text).toBe("SYS");
    expect(req.messages[0]?.content).toContain("USER");
    expect(req.max_tokens).toBe(1024);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test:run -- scripts/lib/llm.test.ts`
Expected: FAIL — `buildClaudeRequest is not exported` / not a function.

- [ ] **Step 3: Add the exported builder and use it**

In `scripts/lib/llm.ts`, change the default model constant (line 17):

```ts
const CLAUDE_MODEL_DEFAULT = "claude-haiku-4-5-20251001";
```

Add this exported function above `generateWithClaude` (after line 210):

```ts
export function buildClaudeRequest(
  model: string,
  systemPrompt: string,
  userContent: string,
): Anthropic.MessageStreamParams {
  return {
    model,
    max_tokens: 1024,
    system: [
      { type: "text", text: systemPrompt, cache_control: { type: "ephemeral" } },
    ],
    messages: [{ role: "user", content: userContent }],
  };
}
```

Replace the inline `client.messages.stream({...})` call (lines 220-238) with:

```ts
  const userContent = `Date: ${opts.date}\n\nActivity:\n\n${formatForPrompt(opts.activity)}`;
  const stream = await client.messages.stream(
    buildClaudeRequest(model, systemPrompt, userContent),
  );
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test:run -- scripts/lib/llm.test.ts`
Expected: PASS (both tests).

- [ ] **Step 5: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add scripts/lib/llm.ts scripts/lib/llm.test.ts
git commit -m "fix(log): drop unsupported adaptive-thinking params so claude-haiku accepts the request"
```

---

### Task 2: Broaden GitHub activity detection to org/collaborator repos

**Files:**
- Modify: `scripts/lib/github.ts:35-116` (`fetchActivity`)
- Test: `scripts/lib/github.test.ts` (create)

**Root cause:** `fetchActivity` only lists `affiliation: "owner"` and keeps repos where `r.owner.login === username && !r.fork`. Org repos, repos where the user is a collaborator, and the user's contributions inside forks are all missed, so the cron logs "0 commits across 0 repos" on real working days. We widen affiliation, key API calls off each repo's real owner, and extract the repo-eligibility filter into a pure testable function.

**Interfaces:**
- Produces: `isEligibleRepo(repo: { owner: { login: string }; fork: boolean; archived: boolean }): boolean` — drops archived repos and forks (forks rarely carry original authored work; keep the existing fork exclusion). Used inside `fetchActivity`.

- [ ] **Step 1: Write the failing test**

```ts
// scripts/lib/github.test.ts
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test:run -- scripts/lib/github.test.ts`
Expected: FAIL — `isEligibleRepo is not exported`.

- [ ] **Step 3: Implement the broadened detection**

Add above `fetchActivity` in `scripts/lib/github.ts`:

```ts
export function isEligibleRepo(repo: {
  owner: { login: string };
  fork: boolean;
  archived: boolean;
}): boolean {
  return !repo.fork && !repo.archived;
}
```

In `fetchActivity`, replace the `octokit.paginate(... listForAuthenticatedUser ...)` call and the `ownedNonForks` filter (lines 47-55) with:

```ts
  const allRepos = await octokit.paginate(octokit.repos.listForAuthenticatedUser, {
    per_page: 100,
    sort: "pushed",
    affiliation: "owner,collaborator,organization_member",
    visibility: includePrivate ? "all" : "public",
  });

  const eligible = allRepos.filter(isEligibleRepo);
```

Update the loop to key off each repo's real owner. Replace `for (const repo of ownedNonForks) {` (line 63) with `for (const repo of eligible) {`, and inside it change the commit + PR-search calls to use `repo.owner.login` as the owner while keeping `author: username`:

```ts
      const raw = await octokit.paginate(octokit.repos.listCommits, {
        owner: repo.owner.login,
        repo: repo.name,
        author: username,
        since,
        until,
        per_page: 100,
      });
```

```ts
      const search = await octokit.search.issuesAndPullRequests({
        q: `repo:${repo.owner.login}/${repo.name} is:pr is:merged merged:${since}..${until} author:${username}`,
        per_page: 30,
      });
```

Leave the `repo: repo.name` field in the pushed `repoActivity` entry as-is (short name is intended for display).

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test:run -- scripts/lib/github.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add scripts/lib/github.ts scripts/lib/github.test.ts
git commit -m "fix(log): detect activity in org/collaborator repos, not just owned ones"
```

**Operational note (no code):** counting commits in **private** org repos requires `ACTIVITY_GITHUB_TOKEN` to have `repo` scope and org SSO authorization. If private-repo work should count, the user must re-issue that token with org access. Public-repo detection works with the current token.

---

### Task 3: Backfill missed days + verify deploy (operational)

**Files:** none (uses the GitHub Actions `workflow_dispatch` already defined in `.github/workflows/daily-log.yml`).

This task runs **after Tasks 1-2 are merged to `main`** so the Action uses the fixed code.

- [ ] **Step 1: Local smoke test against a known active day**

Run (requires `ANTHROPIC_API_KEY`, `ACTIVITY_GITHUB_TOKEN`, `GH_USERNAME`, `LLM_PROVIDER=claude`, `CLAUDE_MODEL=claude-haiku-4-5-20251001` in env):

```bash
npm run log:daily -- --date 2026-06-16
```

Expected: writes `src/content/logs/2026-06-16.mdx` (the day that previously found 40 commits then 400'd). Open the file and confirm frontmatter + body look right.

- [ ] **Step 2: Verify it renders locally**

```bash
npm run build && npm run start
```

Expected: `/log` lists the 2026-06-16 entry; `/log/2026-06-16` renders it. Then `git checkout src/content/logs/2026-06-16.mdx` to discard the local smoke artifact (the Action will regenerate it).

- [ ] **Step 3: Dispatch the backfill on main**

After merge, trigger the workflow over the failed window (2026-06-10 … 2026-06-16):

```bash
gh workflow run daily-log.yml -f from=2026-06-10 -f to=2026-06-16
gh run watch
```

Expected: the run generates entries for active days and the log-bot commits them to `main`.

- [ ] **Step 4: Verify deploy reflects the entries**

Confirm the log-bot push to `main` triggered a Vercel production rebuild and the new entries appear on the live `/log`. If the Git integration does NOT rebuild on log-bot commits, add a deploy hook call to the workflow's "Commit and push" step (note for follow-up; default behavior should rebuild).

- [ ] **Step 5: Commit** — none (entries are committed by the bot).

---

## GROUP B — Single source of truth

### Task 4: `resume.ts` data module

**Files:**
- Create: `src/config/resume.ts`
- Test: `src/config/resume.test.ts`

**Interfaces:**
- Produces:
  - `resume.profile: { name; title; tagline; location; email; phone; site; social: { github; linkedin } }`
  - `resume.stack: readonly string[]`
  - `resume.skills: Record<string, readonly string[]>`
  - `resume.experience: ReadonlyArray<{ company; role; period; location; mode; bullets: readonly string[] }>`
  - `resume.projects: ReadonlyArray<{ name; role; bullets: readonly string[] }>`
  - `resume.education: ReadonlyArray<{ school; detail; period }>`
  - `resume.languages: ReadonlyArray<{ name; level }>`
  - `resume.certifications: readonly string[]`

- [ ] **Step 1: Write the failing test**

```ts
// src/config/resume.test.ts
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test:run -- src/config/resume.test.ts`
Expected: FAIL — cannot find module `./resume`.

- [ ] **Step 3: Create `src/config/resume.ts`**

Author the module with the content below (drawn from the design spec; `as const` for literal types). Skill groups and additions:

```ts
export const resume = {
  profile: {
    name: "Tomás Maritano",
    title: "Fullstack Product Engineer",
    tagline:
      "I turn ambiguous product requirements into reliable, well-architected systems — frontend to infra, with AI woven in.",
    summary:
      "Product engineer with 8+ years building and scaling production web apps in product-led teams. Strong on React/Next.js architecture and complex UI state, increasingly fullstack across Node, PostgreSQL, AWS, Terraform, Docker, and AI systems. I translate ambiguous requirements into clear systems, balancing performance, maintainability, and UX.",
    location: "Escobar, Buenos Aires, Argentina",
    email: "tomymaritano@gmail.com",
    phone: "+54 9 341 276 5870",
    site: "www.tomymaritano.com",
    social: {
      github: "https://github.com/tomymaritano",
      linkedin: "https://linkedin.com/in/tomymaritano",
    },
  },
  stack: [
    "React", "Next.js", "Node.js", "PostgreSQL", "AWS",
    "Terraform", "Docker", "AI Systems", "LiteLLM",
  ],
  skills: {
    "AI & LLM Systems": [
      "LiteLLM", "OpenAI API", "Anthropic Claude", "Google Gemini",
      "Prompt Engineering", "Structured Outputs", "Tool Calling",
      "MCP (Model Context Protocol)", "AI Workflow Design", "AI-Assisted Development",
    ],
    "Frontend": [
      "React", "Next.js", "TypeScript", "Svelte", "Angular", "Vite",
      "Zustand", "Redux", "TanStack Query", "Tailwind CSS", "Radix UI",
      "ProseMirror", "Tiptap",
    ],
    "Backend": [
      "Node.js", "Express", "Hono", "Fastify", "PostgreSQL", "Supabase",
      "Prisma", "REST APIs", "Authentication & Authorization", "Webhooks",
      "Background Jobs", "File Processing Pipelines",
    ],
    "Cloud & Infrastructure": [
      "AWS", "IAM", "CodeArtifact", "S3", "CloudFront", "Lambda",
      "Docker", "Docker Compose", "Terraform", "Cloudflare Workers",
      "Wrangler", "Vercel",
    ],
    "DevOps & Developer Experience": [
      "GitHub Actions", "CI/CD Pipelines", "Monorepos", "Turborepo",
      "PNPM Workspaces", "Git", "Release Management", "Environment Management",
    ],
    "Testing": ["Playwright", "Cypress", "Vitest"],
    "Architecture & Product": [
      "System Design", "Product Engineering", "Domain Modeling",
      "Schema-Driven Architectures", "Event-Driven Systems",
      "Technical Leadership", "Decision Engines", "Product Discovery",
    ],
  },
  experience: [
    {
      company: "Psynth",
      role: "Founding Frontend Engineer",
      period: "Dec 2025 – Present",
      location: "Remote",
      mode: "Remote",
      bullets: [
        "Led design and evolution of a complex document editor for AI-generated clinical reports: structured content, section-level editing, and HTML→DOCX export pipelines.",
        "Drove migration from a legacy TinyMCE/HTML editor to a schema-driven ProseMirror/Tiptap architecture enabling structured content and deterministic exports.",
        "Designed a section-based content model with versioning, auditability, and fine-grained edit/regeneration control in a HIPAA-sensitive workflow.",
        "Managed AWS-based development workflows including package distribution via CodeArtifact, and contributed to infrastructure-as-code (Terraform) and containerized dev environments (Docker).",
        "Participated in CI/CD and deployment workflows supporting AI-powered production systems; built state-heavy React/Next.js systems consistent across generation, autosave, and regeneration.",
      ],
    },
    {
      company: "Unicoin",
      role: "Frontend Developer",
      period: "Jun 2024 – Nov 2025",
      location: "Remote",
      mode: "Remote",
      bullets: [
        "Owned and delivered complex, state-heavy frontend features using React and Next.js in a fintech/crypto product.",
        "Built and maintained production-grade UI flows critical to the core user experience; reduced edge cases and inconsistent states.",
        "Collaborated with product, design, and backend to translate requirements into clear frontend architecture.",
      ],
    },
    {
      company: "Valere Realms",
      role: "Senior Frontend Engineer",
      period: "Aug 2023 – Dec 2024",
      location: "New York, US",
      mode: "Remote",
      bullets: [
        "Led implementation of complex frontend features using React and Next.js in a product-focused environment.",
        "Translated product and UX requirements into reusable components and scalable UI patterns.",
        "Improved maintainability by enforcing clearer component boundaries and state ownership.",
      ],
    },
    {
      company: "Grandvalira SAETDE",
      role: "Fullstack Engineer",
      period: "May 2022 – Nov 2023",
      location: "La Vella, Andorra",
      mode: "On-site",
      bullets: [
        "Developed and maintained business-critical web apps using React, Next.js, and backend integrations.",
        "Owned end-to-end feature delivery, from frontend UI to backend logic and data flow.",
        "Collaborated with internal stakeholders on-site, balancing technical constraints with business needs.",
      ],
    },
    {
      company: "Wolt",
      role: "Frontend Developer",
      period: "May 2020 – May 2022",
      location: "Copenhagen, Denmark",
      mode: "On-site",
      bullets: [
        "Developed internal frontend tools supporting time-critical logistics and operational workflows.",
        "Designed data-driven UIs optimized for clarity, speed, and reliability under real-time conditions.",
        "Managed complex UI state synchronized with backend systems handling live operational data.",
      ],
    },
    {
      company: "Su Web Express",
      role: "Frontend Developer",
      period: "Apr 2017 – Jun 2018",
      location: "Escobar, Buenos Aires",
      mode: "On-site",
      bullets: [
        "Built and maintained client websites with a strong focus on usability and responsive design.",
        "Implemented features and layouts with HTML, CSS, and JavaScript; ensured cross-browser compatibility and performance.",
      ],
    },
  ],
  projects: [
    {
      name: "CriterionX",
      role: "Decision engine for business-critical systems",
      bullets: [
        "Designed a universal, deterministic decision engine codifying business rules as pure, explainable, testable functions with schema-driven validation.",
        "Built composable decision definitions, audit trails, and explainability for safer, transparent decisions in complex business logic.",
        "Focused on API design, composability, testability, and long-term maintainability.",
      ],
    },
    {
      name: "Readied",
      role: "Offline-first note-taking app",
      bullets: [
        "Designed an offline-first Markdown note app focused on data ownership and long-term durability.",
        "Made explicit architectural trade-offs to avoid server dependency, sync complexity, and vendor lock-in.",
      ],
    },
    {
      name: "Dolar Gaucho",
      role: "Financial data & macro dashboard",
      bullets: [
        "Built a data-driven dashboard aggregating Argentine financial and macroeconomic indicators.",
        "Designed frontend architecture for complex visualization, filtering, and time-series exploration.",
      ],
    },
  ],
  education: [
    { school: "Escuela Da Vinci", detail: "Programming, Design & Web Development", period: "2016 – 2019" },
    { school: "UTN", detail: "Bachelor of Engineering", period: "2024 – 2026" },
  ],
  certifications: [
    "Google UX Design Specialization",
    "Google Project Management Certificate",
    "GitHub Foundations",
    "Prompt Engineering for ChatGPT — Vanderbilt University",
    "Coderhouse React.js, Web Development, Product Manager",
  ],
  languages: [
    { name: "Spanish", level: "Native" },
    { name: "English", level: "C1" },
    { name: "Italian", level: "B2" },
    { name: "Portuguese", level: "A2" },
  ],
} as const;

export type Resume = typeof resume;
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test:run -- src/config/resume.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add src/config/resume.ts src/config/resume.test.ts
git commit -m "feat(resume): add single-source resume data module"
```

---

## GROUP C — Site repositioning

### Task 5: `skills.tsx` section component

**Files:**
- Create: `src/components/skills.tsx`
- Test: `src/components/skills.test.tsx`

**Interfaces:**
- Consumes: `resume.skills` (Task 4).
- Produces: `export function Skills(): JSX.Element` — renders each group with the shared mono-uppercase heading and a wrap of skill pills.

- [ ] **Step 1: Write the failing test**

```tsx
// src/components/skills.test.tsx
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test:run -- src/components/skills.test.tsx`
Expected: FAIL — cannot find `./skills`.

- [ ] **Step 3: Implement `src/components/skills.tsx`**

```tsx
import { resume } from "@/config/resume";

const sectionHeading =
  "m-0 mb-5 border-b border-border pb-2.5 font-mono text-[0.6875rem] font-medium uppercase tracking-[0.1em] text-muted-foreground";

export function Skills() {
  return (
    <section className="mb-14">
      <h2 className={sectionHeading}>Skills</h2>
      <div className="flex flex-col gap-6">
        {Object.entries(resume.skills).map(([group, items]) => (
          <div key={group} className="grid grid-cols-1 gap-1.5 sm:grid-cols-[180px_1fr] sm:gap-4">
            <span className="font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-[var(--text-subtle)]">
              {group}
            </span>
            <ul className="m-0 flex flex-wrap gap-x-3 gap-y-1.5 p-0">
              {items.map((skill) => (
                <li
                  key={skill}
                  className="list-none font-serif text-[0.95rem] leading-[1.4] text-muted-foreground"
                >
                  {skill}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test:run -- src/components/skills.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/skills.tsx src/components/skills.test.tsx
git commit -m "feat(about): add Skills section component"
```

---

### Task 6: `experience.tsx` section component

**Files:**
- Create: `src/components/experience.tsx`
- Test: `src/components/experience.test.tsx`

**Interfaces:**
- Consumes: `resume.experience` (Task 4).
- Produces: `export function Experience(): JSX.Element`.

- [ ] **Step 1: Write the failing test**

```tsx
// src/components/experience.test.tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Experience } from "./experience";

describe("Experience", () => {
  it("renders companies, roles, and bullets", () => {
    render(<Experience />);
    expect(screen.getByText("Psynth")).toBeInTheDocument();
    expect(screen.getByText("Founding Frontend Engineer")).toBeInTheDocument();
    expect(screen.getByText(/HTML→DOCX export pipelines/)).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test:run -- src/components/experience.test.tsx`
Expected: FAIL — cannot find `./experience`.

- [ ] **Step 3: Implement `src/components/experience.tsx`**

```tsx
import { resume } from "@/config/resume";

const sectionHeading =
  "m-0 mb-5 border-b border-border pb-2.5 font-mono text-[0.6875rem] font-medium uppercase tracking-[0.1em] text-muted-foreground";

export function Experience() {
  return (
    <section className="mb-14">
      <h2 className={sectionHeading}>Experience</h2>
      <div className="flex flex-col gap-8">
        {resume.experience.map((job) => (
          <article key={`${job.company}-${job.period}`}>
            <header className="mb-2 flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-serif text-base font-medium text-foreground">{job.company}</span>
                <span className="font-serif text-base text-muted-foreground">— {job.role}</span>
              </div>
              <span className="shrink-0 font-mono text-[0.6875rem] uppercase tracking-[0.06em] text-[var(--text-subtle)]">
                {job.period} · {job.location} · {job.mode}
              </span>
            </header>
            <ul className="m-0 ml-5 list-disc">
              {job.bullets.map((b) => (
                <li key={b} className="mb-1 font-serif text-[0.95rem] leading-[1.5] text-muted-foreground">
                  {b}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </section>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test:run -- src/components/experience.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/experience.tsx src/components/experience.test.tsx
git commit -m "feat(about): add Experience section component"
```

---

### Task 7: Rewire hero, about page, and site config to the new positioning

**Files:**
- Modify: `src/config/site.ts:13-14` (role, tagline)
- Modify: `src/components/home/IdentityBlock.tsx` (hero leads with title + stack)
- Modify: `src/app/about/page.tsx` (drop `bio` array; render `<Experience/>` + `<Skills/>`)

No new test (covered by build + the component tests). This is a wiring task.

- [ ] **Step 1: Update `src/config/site.ts`**

Change lines 13-14 to:

```ts
  role: "Fullstack Product Engineer",
  tagline: "Fullstack Product Engineer. I turn ambiguous requirements into reliable systems — frontend to infra, with AI woven in.",
```

- [ ] **Step 2: Update the hero `src/components/home/IdentityBlock.tsx`**

Replace the component body so the title leads and the stack line replaces the role line:

```tsx
import { siteConfig } from "@/config/site";
import { resume } from "@/config/resume";

export function IdentityBlock() {
  return (
    <section className="mb-16">
      <h1 className="m-0 font-serif text-[2rem] font-normal leading-[1.1] tracking-[-0.02em] text-foreground sm:text-[2.5rem]">
        {siteConfig.name}
      </h1>
      <p className="mb-3 mt-3 font-mono text-[0.8125rem] uppercase tracking-[0.08em] text-[var(--accent)]">
        {resume.profile.title}
      </p>
      <p className="mb-4 max-w-[52ch] font-serif text-[1.125rem] leading-[1.5] text-muted-foreground">
        {resume.profile.tagline}
      </p>
      <p className="m-0 font-mono text-[0.75rem] tracking-[0.02em] text-[var(--text-subtle)]">
        {resume.stack.join(" · ")}
      </p>
    </section>
  );
}
```

- [ ] **Step 3: Rewire `src/app/about/page.tsx`**

Delete the `bio` array (lines 10-17) and the "Bio" `<section>` (lines 48-61). Add imports and render the new sections. At the top:

```tsx
import { Experience } from "@/components/experience";
import { Skills } from "@/components/skills";
```

Update the intro paragraph (lines 29-32) to lead with the new positioning, and insert `<Experience />` and `<Skills />` where "Bio" used to be (after the "Now" section). Example placement:

```tsx
      <section className="mb-16">
        <p className="m-0 max-w-[60ch] font-serif text-[1.25rem] leading-[1.45] text-foreground sm:text-[1.375rem]">
          Fullstack Product Engineer based in Buenos Aires. I build production
          systems end to end — frontend, backend, infra — and write about the
          decisions behind them.
        </p>
      </section>

      {/* keep the existing "Now" section */}

      <Experience />
      <Skills />

      {/* keep "What I think about", "How I work", "Elsewhere", "Colophon" */}
```

Also update the page `metadata.description` (line 7) to: `"Tomás Maritano — Fullstack Product Engineer based in Buenos Aires."`

- [ ] **Step 4: Build gate**

Run: `npm run build`
Expected: build succeeds, no type errors. Visually confirm `/` hero and `/about` show the new title, stack, Experience, and Skills.

- [ ] **Step 5: Commit**

```bash
git add src/config/site.ts src/components/home/IdentityBlock.tsx src/app/about/page.tsx
git commit -m "feat: reposition as Fullstack Product Engineer across hero and about"
```

---

## GROUP D — CV download

### Task 8: Install CV generation dependencies

**Files:** Modify `package.json` (via npm).

- [ ] **Step 1: Install**

Run: `npm install docx @react-pdf/renderer`
Expected: both added to `dependencies`; lockfile updated.

- [ ] **Step 2: Sanity import check**

Run: `node -e "require('docx'); console.log('docx ok')"`
Expected: prints `docx ok`.

- [ ] **Step 3: Commit**

```bash
git add package.json package-lock.json
git commit -m "build: add docx and @react-pdf/renderer for CV generation"
```

---

### Task 9: `.docx` CV route (ATS-friendly)

**Files:**
- Create: `src/lib/cv-docx.ts` (pure builder)
- Create: `src/app/cv/docx/route.ts` (handler)
- Test: `src/lib/cv-docx.test.ts`

**Interfaces:**
- Consumes: `resume` (Task 4).
- Produces: `buildCvDocxBuffer(): Promise<Buffer>` — ATS-safe document (plain paragraphs + standard heading styles; NO tables/columns/text-boxes).

- [ ] **Step 1: Write the failing test**

```ts
// src/lib/cv-docx.test.ts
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test:run -- src/lib/cv-docx.test.ts`
Expected: FAIL — cannot find `./cv-docx`.

- [ ] **Step 3: Implement `src/lib/cv-docx.ts`**

```ts
import { Document, Packer, Paragraph, HeadingLevel, TextRun } from "docx";
import { resume } from "@/config/resume";

function heading(text: string) {
  return new Paragraph({ text, heading: HeadingLevel.HEADING_2, spacing: { before: 240, after: 80 } });
}
function bullet(text: string) {
  return new Paragraph({ text, bullet: { level: 0 }, spacing: { after: 40 } });
}

export async function buildCvDocxBuffer(): Promise<Buffer> {
  const { profile, skills, experience, projects, education, languages } = resume;

  const children: Paragraph[] = [
    new Paragraph({ text: profile.name, heading: HeadingLevel.TITLE }),
    new Paragraph({ children: [new TextRun({ text: profile.title, bold: true })] }),
    new Paragraph({ text: `${profile.location} · ${profile.email} · ${profile.phone} · ${profile.site}` }),
    new Paragraph({ text: profile.summary, spacing: { before: 120, after: 120 } }),

    heading("Skills"),
    ...Object.entries(skills).map(
      ([group, items]) => new Paragraph({ children: [new TextRun({ text: `${group}: `, bold: true }), new TextRun(items.join(", "))] }),
    ),

    heading("Experience"),
    ...experience.flatMap((job) => [
      new Paragraph({ children: [new TextRun({ text: `${job.company} — ${job.role}`, bold: true })] }),
      new Paragraph({ children: [new TextRun({ text: `${job.period} · ${job.location} · ${job.mode}`, italics: true })] }),
      ...job.bullets.map(bullet),
    ]),

    heading("Selected Projects"),
    ...projects.flatMap((p) => [
      new Paragraph({ children: [new TextRun({ text: `${p.name} — ${p.role}`, bold: true })] }),
      ...p.bullets.map(bullet),
    ]),

    heading("Education"),
    ...education.map((e) => new Paragraph({ text: `${e.school} — ${e.detail} (${e.period})` })),

    heading("Languages"),
    new Paragraph({ text: languages.map((l) => `${l.name} (${l.level})`).join(", ") }),
  ];

  const doc = new Document({ sections: [{ children }] });
  return Packer.toBuffer(doc);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test:run -- src/lib/cv-docx.test.ts`
Expected: PASS.

- [ ] **Step 5: Implement the route `src/app/cv/docx/route.ts`**

```ts
import { buildCvDocxBuffer } from "@/lib/cv-docx";

export const runtime = "nodejs";

export async function GET() {
  const buffer = await buildCvDocxBuffer();
  return new Response(buffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": 'attachment; filename="Tomas-Maritano-CV.docx"',
      "Cache-Control": "public, max-age=3600",
    },
  });
}
```

- [ ] **Step 6: Build gate + manual download check**

Run: `npm run build && npm run start`, then `curl -sI http://localhost:3000/cv/docx`.
Expected: `200`, `Content-Type: ...wordprocessingml.document`, `Content-Disposition: attachment`. Open the downloaded file in Word/Pages and confirm it's valid and reads as plain selectable text (ATS check).

- [ ] **Step 7: Commit**

```bash
git add src/lib/cv-docx.ts src/lib/cv-docx.test.ts src/app/cv/docx/route.ts
git commit -m "feat(cv): generate ATS-friendly .docx from resume data"
```

---

### Task 10: `.pdf` CV route

**Files:**
- Create: `src/lib/cv-pdf.tsx` (react-pdf document + buffer builder)
- Create: `src/app/cv/pdf/route.ts` (handler)
- Test: `src/lib/cv-pdf.test.ts`

**Interfaces:**
- Consumes: `resume` (Task 4).
- Produces: `buildCvPdfBuffer(): Promise<Buffer>`.

- [ ] **Step 1: Write the failing test**

```ts
// src/lib/cv-pdf.test.ts
import { describe, it, expect } from "vitest";
import { buildCvPdfBuffer } from "./cv-pdf";

describe("buildCvPdfBuffer", () => {
  it("produces a non-empty PDF buffer", async () => {
    const buf = await buildCvPdfBuffer();
    expect(buf.length).toBeGreaterThan(1000);
    expect(buf.subarray(0, 4).toString("latin1")).toBe("%PDF");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test:run -- src/lib/cv-pdf.test.ts`
Expected: FAIL — cannot find `./cv-pdf`.

- [ ] **Step 3: Implement `src/lib/cv-pdf.tsx`**

```tsx
import { Document, Page, Text, View, StyleSheet, renderToBuffer } from "@react-pdf/renderer";
import { resume } from "@/config/resume";

const s = StyleSheet.create({
  page: { padding: 40, fontSize: 10, lineHeight: 1.4, color: "#222" },
  name: { fontSize: 20, marginBottom: 2 },
  title: { fontSize: 11, marginBottom: 6, color: "#555" },
  contact: { fontSize: 9, marginBottom: 10, color: "#555" },
  h2: { fontSize: 12, marginTop: 12, marginBottom: 4, borderBottom: "1 solid #ccc", paddingBottom: 2 },
  jobHead: { fontWeight: 700, marginTop: 6 },
  meta: { fontSize: 9, color: "#777", marginBottom: 2 },
  bullet: { marginLeft: 10, marginBottom: 1 },
});

export async function buildCvPdfBuffer(): Promise<Buffer> {
  const { profile, skills, experience, projects, education, languages } = resume;
  const doc = (
    <Document>
      <Page size="A4" style={s.page}>
        <Text style={s.name}>{profile.name}</Text>
        <Text style={s.title}>{profile.title}</Text>
        <Text style={s.contact}>
          {profile.location} · {profile.email} · {profile.phone} · {profile.site}
        </Text>
        <Text>{profile.summary}</Text>

        <Text style={s.h2}>Skills</Text>
        {Object.entries(skills).map(([group, items]) => (
          <Text key={group}>
            <Text style={{ fontWeight: 700 }}>{group}: </Text>
            {items.join(", ")}
          </Text>
        ))}

        <Text style={s.h2}>Experience</Text>
        {experience.map((job) => (
          <View key={`${job.company}-${job.period}`} wrap={false}>
            <Text style={s.jobHead}>{job.company} — {job.role}</Text>
            <Text style={s.meta}>{job.period} · {job.location} · {job.mode}</Text>
            {job.bullets.map((b) => (
              <Text key={b} style={s.bullet}>• {b}</Text>
            ))}
          </View>
        ))}

        <Text style={s.h2}>Selected Projects</Text>
        {projects.map((p) => (
          <View key={p.name} wrap={false}>
            <Text style={s.jobHead}>{p.name} — {p.role}</Text>
            {p.bullets.map((b) => (
              <Text key={b} style={s.bullet}>• {b}</Text>
            ))}
          </View>
        ))}

        <Text style={s.h2}>Education</Text>
        {education.map((e) => (
          <Text key={e.school}>{e.school} — {e.detail} ({e.period})</Text>
        ))}

        <Text style={s.h2}>Languages</Text>
        <Text>{languages.map((l) => `${l.name} (${l.level})`).join(", ")}</Text>
      </Page>
    </Document>
  );
  return renderToBuffer(doc);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test:run -- src/lib/cv-pdf.test.ts`
Expected: PASS. (If vitest needs JSX in `.tsx` it already supports it via `@vitejs/plugin-react`.)

- [ ] **Step 5: Implement the route `src/app/cv/pdf/route.ts`**

```ts
import { buildCvPdfBuffer } from "@/lib/cv-pdf";

export const runtime = "nodejs";

export async function GET() {
  const buffer = await buildCvPdfBuffer();
  return new Response(buffer, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="Tomas-Maritano-CV.pdf"',
      "Cache-Control": "public, max-age=3600",
    },
  });
}
```

- [ ] **Step 6: Build gate + manual check**

Run: `npm run build && npm run start`, then `curl -sI http://localhost:3000/cv/pdf`.
Expected: `200`, `Content-Type: application/pdf`. Open the PDF and confirm layout.

- [ ] **Step 7: Commit**

```bash
git add src/lib/cv-pdf.tsx src/lib/cv-pdf.test.ts src/app/cv/pdf/route.ts
git commit -m "feat(cv): generate .pdf from resume data"
```

---

### Task 11: Download-CV button on home + about

**Files:**
- Create: `src/components/download-cv.tsx`
- Modify: `src/components/home/IdentityBlock.tsx` (render the button)
- Modify: `src/app/about/page.tsx` (render the button in/after the intro)
- Test: `src/components/download-cv.test.tsx`

**Interfaces:**
- Consumes: the `/cv/docx` and `/cv/pdf` routes (Tasks 9-10), `Button` from `@/components/ui/button`.
- Produces: `export function DownloadCv(): JSX.Element` — two links styled as buttons (a simple two-link group; no JS dropdown needed, keeps it a server component and ATS/crawler-friendly).

- [ ] **Step 1: Write the failing test**

```tsx
// src/components/download-cv.test.tsx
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test:run -- src/components/download-cv.test.tsx`
Expected: FAIL — cannot find `./download-cv`.

- [ ] **Step 3: Implement `src/components/download-cv.tsx`**

```tsx
import { Button } from "@/components/ui/button";

export function DownloadCv() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-[var(--text-subtle)]">
        Download CV
      </span>
      <Button asChild variant="outline" size="sm">
        <a href="/cv/pdf" download>PDF</a>
      </Button>
      <Button asChild variant="outline" size="sm">
        <a href="/cv/docx" download>DOCX</a>
      </Button>
    </div>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test:run -- src/components/download-cv.test.tsx`
Expected: PASS.

- [ ] **Step 5: Render it on home and about**

In `src/components/home/IdentityBlock.tsx`, import and render `<DownloadCv />` after the stack line (inside the section, add `mt-5`):

```tsx
import { DownloadCv } from "@/components/download-cv";
// ...after the stack <p>:
      <div className="mt-5"><DownloadCv /></div>
```

In `src/app/about/page.tsx`, import `DownloadCv` and render `<div className="mb-16"><DownloadCv /></div>` right after the intro `<section>`.

- [ ] **Step 6: Build gate**

Run: `npm run build`
Expected: success. Confirm the buttons appear on `/` and `/about` and download the right files.

- [ ] **Step 7: Commit**

```bash
git add src/components/download-cv.tsx src/components/home/IdentityBlock.tsx src/app/about/page.tsx
git commit -m "feat(cv): add Download CV buttons to home and about"
```

---

## Final verification

- [ ] `npm run test:run` — all suites pass.
- [ ] `npm run build` — clean build.
- [ ] Manual: `/` hero reads "Fullstack Product Engineer" + stack + Download CV; `/about` shows Experience + Skills + Download CV; `/cv/pdf` and `/cv/docx` download valid files; `/log` still renders.
- [ ] Group A: after merge, dispatch backfill and confirm `/log` shows recovered entries.

---

## Self-review (completed)

- **Spec coverage:** Piece 0 → Task 4; Piece 1 → Tasks 5,6,7; Piece 2 → Tasks 8,9,10,11; Piece 3 → Tasks 1,2,3. All spec sections mapped.
- **Placeholder scan:** no TBD/TODO; all code blocks are concrete.
- **Type consistency:** `buildClaudeRequest`, `isEligibleRepo`, `resume.*`, `buildCvDocxBuffer`, `buildCvPdfBuffer`, `Skills`, `Experience`, `DownloadCv` names are consistent across producer/consumer blocks. `resume.profile.summary` is defined in Task 4 and consumed in Tasks 9-10.
