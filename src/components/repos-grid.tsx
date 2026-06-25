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
