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
