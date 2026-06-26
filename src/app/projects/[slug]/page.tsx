import { notFound } from "next/navigation";
import Link from "next/link";
import { getPinnedRepos, getRepoDetail, getReadme } from "@/lib/github-repos";
import { Readme } from "@/components/readme";

export const revalidate = 3600;
export const dynamicParams = true;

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
    <main className="mx-auto min-h-[calc(100vh-80px)] max-w-[720px] px-5 pt-12 pb-24 md:px-8">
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
