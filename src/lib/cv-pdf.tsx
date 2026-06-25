import { Document, Page, Text, View, StyleSheet, renderToBuffer } from "@react-pdf/renderer";
import { resume } from "@/config/resume";

const ACCENT = "#b07c3a";

const s = StyleSheet.create({
  page: { paddingVertical: 40, paddingHorizontal: 44, fontSize: 9.5, lineHeight: 1.45, color: "#1f1f1f", fontFamily: "Helvetica" },
  name: { fontSize: 22, fontFamily: "Helvetica-Bold", color: "#111" },
  title: { fontSize: 11, marginTop: 2, color: ACCENT, fontFamily: "Helvetica-Bold" },
  contact: { fontSize: 8.5, marginTop: 4, color: "#666" },
  rule: { borderBottomWidth: 1, borderBottomColor: "#ddd", marginTop: 8, marginBottom: 10 },
  summary: { marginBottom: 4, color: "#333" },
  h2: { fontSize: 11, marginTop: 14, marginBottom: 5, paddingBottom: 2, color: "#111", fontFamily: "Helvetica-Bold", letterSpacing: 0.5, textTransform: "uppercase", borderBottomWidth: 1, borderBottomColor: ACCENT },
  skillRow: { marginBottom: 2 },
  skillGroup: { fontFamily: "Helvetica-Bold", color: "#111" },
  jobHead: { fontFamily: "Helvetica-Bold", marginTop: 7, color: "#111" },
  meta: { fontSize: 8.5, color: "#777", marginBottom: 2 },
  bullet: { marginLeft: 10, marginBottom: 1.5, color: "#333" },
  tech: { marginTop: 2, marginLeft: 10, fontSize: 8, color: "#888", fontFamily: "Helvetica-Oblique" },
});

export async function buildCvPdfBuffer(): Promise<Buffer> {
  const { profile, skills, experience, projects, education, certifications, languages } = resume;
  const doc = (
    <Document title={`${profile.name} — CV`} author={profile.name}>
      <Page size="A4" style={s.page}>
        <Text style={s.name}>{profile.name}</Text>
        <Text style={s.title}>{profile.title}</Text>
        <Text style={s.contact}>
          {profile.location} · {profile.email} · {profile.phone} · {profile.site}
        </Text>
        <View style={s.rule} />
        <Text style={s.summary}>{profile.summary}</Text>

        <Text style={s.h2}>Skills</Text>
        {Object.entries(skills).map(([group, items]) => (
          <Text key={group} style={s.skillRow}>
            <Text style={s.skillGroup}>{group}: </Text>
            {(items as readonly string[]).join(", ")}
          </Text>
        ))}

        <Text style={s.h2}>Experience</Text>
        {experience.map((job) => (
          <View key={`${job.company}-${job.period}`} wrap={false}>
            <Text style={s.jobHead}>{job.company} — {job.role}</Text>
            <Text style={s.meta}>{job.period} · {job.location} · {job.mode}</Text>
            {job.bullets.map((b) => (
              <Text key={b} style={s.bullet}>• {b}</Text>
            ))}
            <Text style={s.tech}>{job.tech.join(" · ")}</Text>
          </View>
        ))}

        <Text style={s.h2}>Selected Projects</Text>
        {projects.map((p) => (
          <View key={p.name} wrap={false}>
            <Text style={s.jobHead}>{p.name} — {p.role}</Text>
            {p.bullets.map((b) => (
              <Text key={b} style={s.bullet}>• {b}</Text>
            ))}
            <Text style={s.tech}>{p.tech.join(" · ")}</Text>
          </View>
        ))}

        <Text style={s.h2}>Education</Text>
        {education.map((e) => (
          <Text key={e.school}>{e.school} — {e.detail} ({e.period})</Text>
        ))}

        <Text style={s.h2}>Certifications</Text>
        {certifications.map((c) => (
          <Text key={c} style={s.bullet}>• {c}</Text>
        ))}

        <Text style={s.h2}>Languages</Text>
        <Text>{languages.map((l) => `${l.name} (${l.level})`).join(" · ")}</Text>
      </Page>
    </Document>
  );
  return renderToBuffer(doc);
}
