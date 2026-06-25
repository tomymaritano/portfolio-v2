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
