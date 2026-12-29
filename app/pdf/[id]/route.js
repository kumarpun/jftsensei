import { queryOne } from "@/lib/db";
import { getUser } from "@/lib/session";
import { ensurePdfs } from "@/lib/pdfs";
import { hasCategoryPdfAccess } from "@/lib/access";

// Sends Blob-stored PDFs on to their Blob URL; streams older DB-stored ones inline. Customers only get visible ones; admins can open any.
// A category's PDF needs access to that category, and its Blob file is streamed through here: the Blob URL is public,
// so redirecting to it would hand out a link that works for anyone.
// ?stream=1 (the PDF page on the site) always streams: its reader cannot follow the redirect to another domain.
export async function GET(req, { params }) {
  const user = await getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const { id } = await params;
  await ensurePdfs();
  const pdf = await queryOne(
    `SELECT p.title, p.blob_url, p.category_id, f.data FROM pdfs p LEFT JOIN pdf_files f ON f.pdf_id = p.id WHERE p.id = ?${user.role === "admin" ? "" : " AND p.visible = 1"}`,
    [Number(id)]
  );
  if (pdf?.category_id && user.role !== "admin" && !(await hasCategoryPdfAccess(user.id, pdf.category_id))) return new Response("Forbidden", { status: 403 });
  let body = pdf?.data;
  if (pdf?.blob_url && (pdf.category_id || new URL(req.url).searchParams.has("stream"))) {
    const file = await fetch(pdf.blob_url, { cache: "no-store" });
    if (!file.ok) return new Response("Could not load the PDF", { status: 502 });
    body = file.body;
  } else if (pdf?.blob_url) return Response.redirect(pdf.blob_url, 302);
  if (!body) return new Response("Not found", { status: 404 });
  const name = `${pdf.title.replace(/[^\w\- ]+/g, "").trim() || "document"}.pdf`;
  return new Response(body, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${name}"`,
      "Cache-Control": pdf.category_id ? "private, no-store" : "private, max-age=3600",
    },
  });
}
