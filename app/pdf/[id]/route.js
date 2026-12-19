import { queryOne } from "@/lib/db";
import { getUser } from "@/lib/session";
import { ensurePdfs } from "@/lib/pdfs";

// Streams an uploaded PDF inline. Customers only get visible ones; admins can open any.
export async function GET(_req, { params }) {
  const user = await getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const { id } = await params;
  await ensurePdfs();
  const pdf = await queryOne(
    `SELECT p.title, f.data FROM pdfs p JOIN pdf_files f ON f.pdf_id = p.id WHERE p.id = ?${user.role === "admin" ? "" : " AND p.visible = 1"}`,
    [Number(id)]
  );
  if (!pdf) return new Response("Not found", { status: 404 });
  const name = `${pdf.title.replace(/[^\w\- ]+/g, "").trim() || "document"}.pdf`;
  return new Response(pdf.data, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${name}"`,
      "Cache-Control": "private, max-age=3600",
    },
  });
}
