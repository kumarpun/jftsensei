import { queryOne } from "@/lib/db";
import { getUser } from "@/lib/session";
import { ensurePdfs } from "@/lib/pdfs";

// Sends Blob-stored PDFs on to their Blob URL; streams older DB-stored ones inline. Customers only get visible ones; admins can open any.
export async function GET(_req, { params }) {
  const user = await getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const { id } = await params;
  await ensurePdfs();
  const pdf = await queryOne(
    `SELECT p.title, p.blob_url, f.data FROM pdfs p LEFT JOIN pdf_files f ON f.pdf_id = p.id WHERE p.id = ?${user.role === "admin" ? "" : " AND p.visible = 1"}`,
    [Number(id)]
  );
  if (pdf?.blob_url) return Response.redirect(pdf.blob_url, 302);
  if (!pdf?.data) return new Response("Not found", { status: 404 });
  const name = `${pdf.title.replace(/[^\w\- ]+/g, "").trim() || "document"}.pdf`;
  return new Response(pdf.data, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${name}"`,
      "Cache-Control": "private, max-age=3600",
    },
  });
}
