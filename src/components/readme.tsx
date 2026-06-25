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
