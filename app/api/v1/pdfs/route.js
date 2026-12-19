import { route, json } from "@/lib/api";
import { visiblePdfs } from "@/lib/pdfs";

// PDFs the admin has shown on the Free Sets tab. `url` is relative: fetch it with the Bearer header.
export const GET = route(async () => {
  const pdfs = await visiblePdfs();
  return json({
    pdfs: pdfs.map((p) => ({ id: p.id, title: p.title, size: Number(p.size), url: `/pdf/${p.id}` })),
  });
});
