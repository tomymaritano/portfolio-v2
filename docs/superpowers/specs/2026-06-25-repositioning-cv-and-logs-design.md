# Portfolio repositioning + downloadable CV + daily-logs fix — Design

Date: 2026-06-25
Status: Approved (brainstorming)
Branch: `feat/repositioning-cv-and-logs-fix`

## Goal

Reposition `portfolio-v2` from the current "writer-engineer" framing to a **Fullstack
Product Engineer** hiring surface, add a downloadable CV (`.docx` ATS-friendly + `.pdf`)
generated from a single source of truth, and fix the daily-logs pipeline that has never
produced an automated entry.

This is a **pivot**: it inverts the 2026-05-13 "rebuild around writer-engineer" decision.
Writing and Log stay on the site but become secondary surfaces below the technical content.

## Decisions (locked during brainstorming)

1. **Positioning:** Pivot técnico. Headline = "Fullstack Product Engineer", technical
   content primary, Writing/Log secondary (kept, moved lower).
2. **CV:** Both `.docx` (ATS-friendly) and `.pdf`, **generated on-the-fly** from one data
   source — no manually maintained files in `/public`.
3. **Repo:** Re-adapt the existing repo. Do NOT start a new one. Current stack
   (Next.js 16, React 19, TS, Tailwind v4, shadcn, content-collections, GH Actions LLM
   pipeline) is itself a selling point.

## Three independent pieces (ship order: 3 → 0 → 1 → 2)

Piece 3 (logs fix) is fully independent and should ship first as a quick win. Piece 0
(data model) unblocks Pieces 1 and 2.

---

### Piece 0 — Single source of truth: `src/config/resume.ts`

Today identity is in `src/config/site.ts`, but experience is hardcoded in
`src/app/about/page.tsx` (the `bio` array, lines 10-17) and there is no skills data at all.
Create a typed module that feeds the site, the `.docx`, and the `.pdf`.

```ts
export interface ResumeExperience {
  company: string; role: string; period: string;
  location: string; mode: "Remote" | "On-site" | "Hybrid";
  bullets: string[];
}
export interface ResumeProject { name: string; role: string; bullets: string[] }

export const resume = {
  profile: {
    name: "Tomás Maritano",
    title: "Fullstack Product Engineer",
    tagline: "I turn ambiguous product requirements into reliable, well-architected systems — frontend to infra, with AI woven in.",
    location: "Escobar, Buenos Aires, Argentina",
    email: "tomymaritano@gmail.com",
    phone: "+54 9 341 276 5870",
    site: "www.tomymaritano.com",
    social: { github: "...", linkedin: "..." },
  },
  // hero stack line
  stack: ["React","Next.js","Node.js","PostgreSQL","AWS","Terraform","Docker","AI Systems","LiteLLM"],
  skills: {
    "AI & LLM Systems": ["LiteLLM","OpenAI API","Anthropic Claude","Google Gemini","Prompt Engineering","Structured Outputs","Tool Calling","MCP (Model Context Protocol)","AI Workflow Design","AI-Assisted Development"],
    "Frontend": ["React","Next.js","TypeScript","Svelte","Angular","Vite","Zustand","Redux","TanStack Query","Tailwind CSS","Radix UI","ProseMirror","Tiptap"],
    "Backend": ["Node.js","Express","Hono","Fastify","PostgreSQL","Supabase","Prisma","REST APIs","Authentication & Authorization","Webhooks","Background Jobs","File Processing Pipelines"],
    "Cloud & Infrastructure": ["AWS","IAM","CodeArtifact","S3","CloudFront","Lambda","Docker","Docker Compose","Terraform","Cloudflare Workers","Wrangler","Vercel"],
    "DevOps & Developer Experience": ["GitHub Actions","CI/CD Pipelines","Monorepos","Turborepo","PNPM Workspaces","Git","Release Management","Environment Management"],
    "Testing": ["Playwright","Cypress","Vitest"],
    "Architecture & Product": ["System Design","Product Engineering","Domain Modeling","Schema-Driven Architectures","Event-Driven Systems","Technical Leadership","Decision Engines","Product Discovery"],
  },
  experience: [ /* Psynth … Su Web Express, see content below */ ],
  projects: [ /* Readied, Dolar Gaucho, CriterionX */ ],
  education: [ /* Escuela Da Vinci, UTN */ ],
  certifications: [ /* … */ ],
  languages: [ { name: "Spanish", level: "Native" }, { name: "English", level: "C1" }, { name: "Portuguese", level: "A2" }, { name: "Italian", level: "B2" } ],
} as const;
```

**Experience content** (refined per user, fullstack-leaning bullets):

- **Psynth — Founding Frontend Engineer** · Dec 2025–Present · Remote
  - Led design and evolution of a complex document editor for AI-generated clinical
    reports: structured content, section-level editing, HTML→DOCX export pipelines.
  - Drove migration from a legacy TinyMCE/HTML editor to a schema-driven
    ProseMirror/Tiptap architecture enabling structured content and deterministic exports.
  - Designed a section-based content model with versioning, auditability, and fine-grained
    edit/regeneration control in a HIPAA-sensitive workflow.
  - Managed AWS-based development workflows including package distribution via CodeArtifact
    and infrastructure collaboration.
  - Contributed to infrastructure-as-code (Terraform) and containerized dev environments
    (Docker); participated in CI/CD and deployment for AI-powered production systems.
  - Built state-heavy React/Next.js systems consistent across async flows (generation,
    autosave, regeneration); contributed AI-assisted editing UX and regeneration logic.
- **Unicoin — Frontend Developer** · Jun 2024–Nov 2025 · Remote (fintech/crypto)
- **Valere Realms — Senior Frontend Engineer** · Aug 2023–Dec 2024 · New York, Remote
- **Grandvalira SAETDE — Fullstack Engineer** · May 2022–Nov 2023 · Andorra, On-site
- **Wolt — Frontend Developer** · May 2020–May 2022 · Copenhagen, On-site
- **Su Web Express — Frontend Developer** · Apr 2017–Jun 2018 · Escobar, On-site

(Full bullets per the user's resume text, condensed to 3-5 bullets each for the page;
the `.docx`/`.pdf` use the same data so they stay in sync.)

**Personal projects:**

- **CriterionX — Decision engine:** schema-driven, deterministic business-rules engine;
  composable decision definitions, audit trails, explainability; API design, composability,
  testability, long-term maintainability.
- **Readied — Offline-first Markdown notes:** data ownership and durability; explicit
  trade-offs to avoid server dependency, sync complexity, vendor lock-in.
- **Dolar Gaucho — Financial/macro dashboard:** Argentine financial indicators; complex
  data visualization, filtering, time-series exploration; performance + trust.

**Education:** Escuela Da Vinci (Programming, Design & Web Dev, 2016-2019); UTN (Bachelor
of Engineering, 2024-2026). **Certifications:** Coderhouse React/Web Dev/PM, GitHub
Foundations, Google UX Design, Google Project Management, Vanderbilt Prompt Engineering
series, Webflow 101, Asana AI.

---

### Piece 1 — Site repositioning (pivot)

- **Home hero** (`src/app/page.tsx` + `src/components/home/IdentityBlock.tsx`): lead with
  "Fullstack Product Engineer" and the `resume.stack` line. Move Writing/Log sections
  lower; keep them.
- **`src/components/skills.tsx`** (new, lowercase filename — Vercel build is
  case-sensitive): grouped grid driven by `resume.skills`. Editorial styling — mono
  uppercase category headings, `--accent`, `max-w-[720px]` container, font-serif body.
- **`src/components/experience.tsx`** (new): timeline driven by `resume.experience`,
  replacing the inline `bio` array.
- **`src/app/about/page.tsx`**: consume `resume.ts` instead of hardcoded data; render
  `<Experience/>` and `<Skills/>`.
- `src/config/site.ts` `role` and `src/app/layout.tsx` metadata.keywords updated to the
  new positioning (SEO).

### Piece 2 — Downloadable CV (`.docx` + `.pdf`)

- **`src/app/cv/docx/route.ts`** — `runtime = "nodejs"`; build the document with the
  **`docx`** npm package from `resume.ts`. ATS-safe: plain paragraphs, standard heading
  styles, real text, **no tables/columns/text-boxes**. Returns
  `Content-Disposition: attachment; filename="Tomas-Maritano-CV.docx"`.
- **`src/app/cv/pdf/route.ts`** — `runtime = "nodejs"`; render with
  **`@react-pdf/renderer`** (serverless-friendly, no headless browser). Same data source.
- **Download control** — reuse `src/components/ui/button.tsx`; a `[ Download CV ▾ ]`
  button with docx | pdf options. Placed on home and about.
- New deps: `docx`, `@react-pdf/renderer`.

### Piece 3 — Daily-logs pipeline fix

1. **Blocking bug** — `scripts/lib/llm.ts` `generateWithClaude`: remove (or gate behind a
   model-capability check) `thinking: { type: "adaptive" }` and `output_config: { effort: "low" }`
   so `claude-haiku-4-5-20251001` accepts the request. Fix the stale
   `CLAUDE_MODEL_DEFAULT = "claude-opus-4-7"`.
2. **Activity detection** — `scripts/lib/github.ts` `fetchActivity`: broaden affiliation to
   include org/collaborator repos (currently only owned non-fork non-archived). Confirm the
   commit-author mapping to `GH_USERNAME=tomymaritano`. **Dependency:** counting private/org
   repos may require `ACTIVITY_GITHUB_TOKEN` with broader scope (user action).
3. **Backfill** — after the fix, run `workflow_dispatch` with `--from 2026-06-10 --to
   2026-06-16` (the days that failed with the 400) to recover missed entries.
4. **Deploy verification** — confirm the log-bot push to `main` triggers a Vercel rebuild
   (content-collections is build-time). Default Git integration should; verify after first
   real entry.

## Testing strategy

- **Piece 0/1:** type-check + `npm run build` succeeds; visual check of home + about.
- **Piece 2:** unit-test that the docx/pdf routes return 200 with the correct
  content-type and a non-empty buffer; manual open of generated files to confirm they're
  valid and ATS-parseable (docx: paste-into-plain-text sanity check).
- **Piece 3:** run `npm run log:daily -- --date <a-day-with-commits>` locally against a
  test token to confirm an entry is generated and written; verify `/log` renders it after
  build. Then dispatch the backfill.

## Out of scope

- Visual redesign beyond what the new sections require (keep paper-and-ink system).
- CMS / admin UI for resume data (it lives in `resume.ts`).
- i18n (EN only, per existing convention).

## Constraints / gotchas (from project memory)

- New component filenames **lowercase** (Vercel case-sensitive build).
- `rm -rf .next` before build if any route folders are renamed.
- Inline HTML injection is hook-blocked; use `next/script` for any JSON-LD.
- No new `.module.css`; Tailwind v4 tokens in `globals.css` `@theme`.
