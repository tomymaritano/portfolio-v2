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
                <li key={b} className="mb-1 font-serif text-[0.95rem] leading-normal text-muted-foreground">
                  {b}
                </li>
              ))}
            </ul>
            <p className="mt-2 font-mono text-[0.6875rem] leading-[1.6] text-(--text-subtle)">
              {job.tech.join(" · ")}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
