import { notFound, redirect } from "next/navigation";
import { queryOne } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { hasCategoryPdfAccess } from "@/lib/access";
import { ensurePdfs } from "@/lib/pdfs";
import { backTo } from "@/lib/back";
import PdfViewer from "@/components/PdfViewer";

export default async function PdfPage({ params, searchParams }) {
  const { id } = await params;
  const { from } = await searchParams;
  const user = await requireRole("customer");
  await ensurePdfs();
  const pdf = await queryOne("SELECT id, title, category_id FROM pdfs WHERE id = ? AND visible = 1", [Number(id)]);
  if (!pdf) notFound();
  if (pdf.category_id && !(await hasCategoryPdfAccess(user.id, pdf.category_id))) redirect("/customer/packages");
  return <PdfViewer id={pdf.id} title={pdf.title} backHref={backTo(from)} />;
}
