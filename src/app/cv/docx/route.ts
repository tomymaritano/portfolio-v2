import { buildCvDocxBuffer } from "@/lib/cv-docx";

export const runtime = "nodejs";

export async function GET() {
  const buffer = await buildCvDocxBuffer();
  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": 'attachment; filename="Tomas-Maritano-CV.docx"',
      "Cache-Control": "public, max-age=3600",
    },
  });
}
