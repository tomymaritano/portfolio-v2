# GitHub-backed Projects — Design

Date: 2026-06-25
Status: Approved (brainstorming)
Branch: `feat/github-projects` (off `main`, independent of the CV/logs PR)

## Goal

Make GitHub the single source of truth for projects. `/projects` mirrors the
repos the user has **pinned** on their GitHub profile; the detail page renders
each repo's **README** on-site. The user maintains only their repos and pins;
the portfolio reflects them automatically.

## Decisions (locked during brainstorming)

1. **Source of truth:** GitHub. The portfolio holds no project documentation.
2. **Which repos:** the profile's **pinned** repositories (up to 6), fetched via
   the GitHub GraphQL API. Re-pinning on GitHub updates the site.
3. **Detail:** full README rendered on-site (user will improve repo docs).
4. **MDX `projects` collection is deleted** — it becomes unused. The three
   personal projects still live in `resume.ts` (CV), so no storytelling is lost.
5. **Home `SelectedWork`** switches from MDX to the top pinned repos (forced by
   the deletion; also keeps one source).
6. **Freshness:** ISR, `revalidate = 3600` (1h).

## Architecture

```
GitHub GraphQL (pinnedItems) ─┐
GitHub REST (/readme)        ─┤→ src/lib/github-repos.ts ─→ /projects (grid)
                                                          ─→ /projects/[slug] (README)
                                                          ─→ home SelectedWork (top 3)
```

### `src/lib/github-repos.ts` (server-only)

Single module owning all GitHub access and shape-mapping. Pure mappers are
exported for unit testing; network calls use `fetch` with Next ISR options.

Types:

```ts
export interface RepoCard {
  slug: string;          // repo name, used as the route param
  name: string;          // display name
  description: string;   // repo description ("" if none)
  url: string;           // html_url
  stars: number;
  language: string | null;
  languageColor: string | null;
  topics: string[];
  pushedAt: string;      // ISO
}
export interface RepoDetail extends RepoCard {
  owner: string;
  defaultBranch: string;
  homepageUrl: string | null;
}
```

Functions:
- `getPinnedRepos(): Promise<RepoCard[]>` — GraphQL query
  `viewer`-independent: `user(login: GH_USERNAME) { pinnedItems(first: 6, types: [REPOSITORY]) { nodes { ... on Repository { name description url stargazerCount primaryLanguage { name color } repositoryTopics(first: 10) { nodes { topic { name } } } pushedAt } } } }`.
  Maps via pure `mapPinnedNode(node): RepoCard`. Returns `[]` on any error or
  missing token (never throws).
- `getRepoDetail(slug): Promise<RepoDetail | null>` — finds the repo among
  pinned (so only pinned repos are routable) and returns its detail incl.
  `defaultBranch`.
- `getReadme(owner, repo): Promise<string | null>` — REST
  `GET /repos/{owner}/{repo}/readme` with `Accept: application/vnd.github.raw`.
  Returns markdown text or `null`.
- `rewriteReadmeUrls(markdown, owner, repo, branch): string` — pure: rewrites
  relative image/link targets to
  `https://raw.githubusercontent.com/{owner}/{repo}/{branch}/...` (images) and
  `https://github.com/{owner}/{repo}/blob/{branch}/...` (links). Exported and
  unit-tested.

Auth: reads `process.env.GITHUB_TOKEN`. GraphQL requires a token even for public
data. If absent, `getPinnedRepos` returns `[]` (graceful) and pages render an
empty state linking to `siteConfig.social.github`.

`GH_USERNAME`: reuse the existing convention (`process.env.GH_USERNAME`) with a
fallback to `"tomymaritano"`.

### Routes & components

- `src/app/projects/page.tsx` — Server Component, `export const revalidate = 3600`.
  Calls `getPinnedRepos()`, renders `<ReposGrid repos={...} />`. Empty state when
  `[]`.
- `src/components/repos-grid.tsx` — editorial card grid: name, description,
  language dot + label, ★ stars, topics, links to `/projects/[slug]`.
- `src/app/projects/[slug]/page.tsx` — Server Component, `revalidate = 3600`,
  `dynamicParams = false`, `generateStaticParams` from pinned slugs. Renders repo
  header (name, description, ★, language, "View on GitHub", homepage if any) +
  `<Readme markdown={...} />`. `notFound()` if `getRepoDetail` is null.
- `src/components/readme.tsx` — Server Component using `react-markdown`
  + `remark-gfm` (no interactivity needed). **No raw HTML** (react-markdown
  escapes by default → XSS-safe).
  Applies `rewriteReadmeUrls` before rendering and an `urlTransform` that leaves
  the already-absolute URLs intact. Styled with the existing prose classes; code
  blocks rendered as plain styled `<pre>` (shiki highlighting is a future
  enhancement, explicitly out of scope).
- `src/components/home/SelectedWork.tsx` — change its data source: home
  `page.tsx` calls `getPinnedRepos()` and passes the top 3 as the existing
  card shape. Update `SelectedWork` props to the `RepoCard` fields it needs
  (name, slug, description). Remove its dependency on `allProjects`.

### Deletions

- `src/content/projects/` (all `*.mdx`).
- The `projects` collection in `content-collections.ts` (and the `projectSchema`).
- `src/app/projects/[slug]/page.tsx` MDX version (replaced) and
  `src/app/projects/ProjectsClient.tsx` (replaced by `repos-grid.tsx`).
- Remove `allProjects` imports from `src/app/page.tsx` and `src/app/projects/page.tsx`.

After removing a route's old folder content, run `rm -rf .next` before building
(project memory: stale type validator after route changes).

## New dependencies

`react-markdown`, `remark-gfm`.

## Error handling

- Missing/invalid token or API failure → `getPinnedRepos` / `getReadme` return
  `[]` / `null`; pages render graceful empty/partial states. Build never fails on
  GitHub being unreachable.
- ISR keeps the last good render if a background revalidation fails.

## Testing

- **Pure mappers** (`mapPinnedNode`, `rewriteReadmeUrls`): unit tests with
  fixtures (a sample GraphQL node; a README with relative `./img.png`,
  `docs/x.md`, and absolute URLs — assert only relatives are rewritten).
- **`getPinnedRepos` token-absent path**: returns `[]` (mock env).
- **`ReposGrid`**: renders cards from a fixture (names, stars, language, topic).
- **`Readme`**: renders markdown (heading, gfm table, link) from a fixture string.

## Out of scope

- Syntax highlighting in READMEs (plain styled code blocks for v1).
- Caching beyond Next ISR.
- Showing non-pinned repos, private repos, or contribution graphs.

## Setup the user must do (one time)

Add a `GITHUB_TOKEN` env var **in Vercel** (and local `.env` for dev): a classic
token with `read:user` + `public_repo`, or a fine-grained read-only token. The
Actions secret `ACTIVITY_GITHUB_TOKEN` does not apply to the Next runtime.

## Constraints (project memory)

- Lowercase new filenames (Vercel case-sensitive build).
- No new `.module.css`; Tailwind v4 only; reuse editorial tokens
  (`--accent`, `font-serif`/`font-mono`, `max-w-[720px]`).
- `rm -rf .next` before build after route folder changes.
- EN only.
