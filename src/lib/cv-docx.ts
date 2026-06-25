import { Document, Packer, Paragraph, HeadingLevel, TextRun } from "docx";
import { resume } from "@/config/resume";

function heading(text: string) {
  return new Paragraph({ text, heading: HeadingLevel.HEADING_2, spacing: { before: 240, after: 80 } });
}
function bullet(text: string) {
  return new Paragraph({ text, bullet: { level: 0 }, spacing: { after: 40 } });
}

export async function buildCvDocxBuffer(): Promise<Buffer> {
  const { profile, skills, experience, projects, education, languages } = resume;

  const children: Paragraph[] = [
    new Paragraph({ text: profile.name, heading: HeadingLevel.TITLE }),
    new Paragraph({ children: [new TextRun({ text: profile.title, bold: true })] }),
    new Paragraph({ text: `${profile.location} · ${profile.email} · ${profile.phone} · ${profile.site}` }),
    new Paragraph({ text: profile.summary, spacing: { before: 120, after: 120 } }),

    heading("Skills"),
    ...Object.entries(skills).map(
      ([group, items]) => new Paragraph({ children: [new TextRun({ text: `${group}: `, bold: true }), new TextRun((items as readonly string[]).join(", "))] }),
    ),

    heading("Experience"),
    ...experience.flatMap((job) => [
      new Paragraph({ children: [new TextRun({ text: `${job.company} — ${job.role}`, bold: true })] }),
      new Paragraph({ children: [new TextRun({ text: `${job.period} · ${job.location} · ${job.mode}`, italics: true })] }),
      ...job.bullets.map(bullet),
    ]),

    heading("Selected Projects"),
    ...projects.flatMap((p) => [
      new Paragraph({ children: [new TextRun({ text: `${p.name} — ${p.role}`, bold: true })] }),
      ...p.bullets.map(bullet),
    ]),

    heading("Education"),
    ...education.map((e) => new Paragraph({ text: `${e.school} — ${e.detail} (${e.period})` })),

    heading("Languages"),
    new Paragraph({ text: languages.map((l) => `${l.name} (${l.level})`).join(", ") }),
  ];

  const doc = new Document({ sections: [{ children }] });
  return Packer.toBuffer(doc);
}
