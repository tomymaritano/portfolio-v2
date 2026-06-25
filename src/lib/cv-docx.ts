import { Document, Packer, Paragraph, HeadingLevel, TextRun } from "docx";
import { resume } from "@/config/resume";

function heading(text: string) {
  return new Paragraph({
    text,
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 260, after: 80 },
  });
}

function bullet(text: string) {
  return new Paragraph({ text, bullet: { level: 0 }, spacing: { after: 30 } });
}

function techLine(items: readonly string[]) {
  return new Paragraph({
    spacing: { before: 30, after: 120 },
    children: [
      new TextRun({ text: "Tech: ", bold: true, color: "595959", size: 18 }),
      new TextRun({ text: items.join(" · "), color: "595959", size: 18 }),
    ],
  });
}

export async function buildCvDocxBuffer(): Promise<Buffer> {
  const { profile, skills, experience, projects, education, certifications, languages } = resume;

  const children: Paragraph[] = [
    new Paragraph({ text: profile.name, heading: HeadingLevel.TITLE }),
    new Paragraph({ children: [new TextRun({ text: profile.title, bold: true, size: 26 })] }),
    new Paragraph({
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: `${profile.location} · ${profile.email} · ${profile.phone} · ${profile.site}`,
          color: "595959",
        }),
      ],
    }),
    new Paragraph({ text: profile.summary, spacing: { before: 60, after: 120 } }),

    heading("Skills"),
    ...Object.entries(skills).map(
      ([group, items]) =>
        new Paragraph({
          spacing: { after: 30 },
          children: [
            new TextRun({ text: `${group}: `, bold: true }),
            new TextRun((items as readonly string[]).join(", ")),
          ],
        }),
    ),

    heading("Experience"),
    ...experience.flatMap((job) => [
      new Paragraph({
        spacing: { before: 60 },
        children: [new TextRun({ text: `${job.company} — ${job.role}`, bold: true })],
      }),
      new Paragraph({
        children: [
          new TextRun({
            text: `${job.period} · ${job.location} · ${job.mode}`,
            italics: true,
            color: "595959",
          }),
        ],
      }),
      ...job.bullets.map(bullet),
      techLine(job.tech),
    ]),

    heading("Selected Projects"),
    ...projects.flatMap((p) => [
      new Paragraph({
        spacing: { before: 60 },
        children: [new TextRun({ text: `${p.name} — ${p.role}`, bold: true })],
      }),
      ...p.bullets.map(bullet),
      techLine(p.tech),
    ]),

    heading("Education"),
    ...education.map(
      (e) => new Paragraph({ text: `${e.school} — ${e.detail} (${e.period})`, spacing: { after: 30 } }),
    ),

    heading("Certifications"),
    ...certifications.map((c) => bullet(c)),

    heading("Languages"),
    new Paragraph({ text: languages.map((l) => `${l.name} (${l.level})`).join(" · ") }),
  ];

  const doc = new Document({ sections: [{ children }] });
  return Packer.toBuffer(doc);
}
