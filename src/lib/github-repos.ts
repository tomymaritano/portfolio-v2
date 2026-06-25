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
    if (!url || /^(https?:|mailto:|#|data:|\/\/)/.test(url)) return url;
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
