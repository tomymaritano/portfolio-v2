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
