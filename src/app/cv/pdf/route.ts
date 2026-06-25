import { buildCvPdfBuffer } from "@/lib/cv-pdf";

export const runtime = "nodejs";

export async function GET() {
  const buffer = await buildCvPdfBuffer();
  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="Tomas-Maritano-CV.pdf"',
      "Cache-Control": "public, max-age=3600",
    },
  });
}
