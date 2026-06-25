import { Document, Page, Text, View, StyleSheet, renderToBuffer } from "@react-pdf/renderer";
import { resume } from "@/config/resume";

const s = StyleSheet.create({
  page: { padding: 40, fontSize: 10, lineHeight: 1.4, color: "#222" },
  name: { fontSize: 20, marginBottom: 2 },
  title: { fontSize: 11, marginBottom: 6, color: "#555" },
  contact: { fontSize: 9, marginBottom: 10, color: "#555" },
  h2: { fontSize: 12, marginTop: 12, marginBottom: 4, borderBottom: "1 solid #ccc", paddingBottom: 2 },
  jobHead: { fontWeight: 700, marginTop: 6 },
  meta: { fontSize: 9, color: "#777", marginBottom: 2 },
  bullet: { marginLeft: 10, marginBottom: 1 },
});

export async function buildCvPdfBuffer(): Promise<Buffer> {
  const { profile, skills, experience, projects, education, languages } = resume;
  const doc = (
    <Document>
      <Page size="A4" style={s.page}>
        <Text style={s.name}>{profile.name}</Text>
        <Text style={s.title}>{profile.title}</Text>
        <Text style={s.contact}>
          {profile.location} · {profile.email} · {profile.phone} · {profile.site}
        </Text>
        <Text>{profile.summary}</Text>

        <Text style={s.h2}>Skills</Text>
        {Object.entries(skills).map(([group, items]) => (
          <Text key={group}>
            <Text style={{ fontWeight: 700 }}>{group}: </Text>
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
          </View>
        ))}

        <Text style={s.h2}>Selected Projects</Text>
        {projects.map((p) => (
          <View key={p.name} wrap={false}>
            <Text style={s.jobHead}>{p.name} — {p.role}</Text>
            {p.bullets.map((b) => (
              <Text key={b} style={s.bullet}>• {b}</Text>
            ))}
          </View>
        ))}

        <Text style={s.h2}>Education</Text>
        {education.map((e) => (
          <Text key={e.school}>{e.school} — {e.detail} ({e.period})</Text>
        ))}

        <Text style={s.h2}>Languages</Text>
        <Text>{languages.map((l) => `${l.name} (${l.level})`).join(", ")}</Text>
      </Page>
    </Document>
  );
  return renderToBuffer(doc);
}
