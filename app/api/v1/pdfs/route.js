import { route, json } from "@/lib/api";
import { visiblePdfs, freeCategoryPdfs, pdfKinds } from "@/lib/pdfs";
import { mergeLinkedFree } from "@/lib/linked";

// PDFs the admin has shown on the Free Sets tab. kinds lists "learning" and/or "interview";
// kind (the first of them) is kept for app builds that read a single type.
// `url` is the public Blob URL, or for older DB-stored PDFs a relative path to fetch with the Bearer header.
// categoryPdfs are the PDFs of free categories; those of paid ones come with the purchase in /my-packages. Always fetched with the Bearer header.
export const GET = route(async () => {
  const pdfs = await visiblePdfs();
  const categoryPdfs = await mergeLinkedFree(await freeCategoryPdfs());
  return json({
    pdfs: pdfs.map((p) => ({ id: p.id, title: p.title, kinds: pdfKinds(p.kind), kind: pdfKinds(p.kind)[0], size: Number(p.size), url: p.blob_url || `/pdf/${p.id}` })),
    categoryPdfs: categoryPdfs.map((p) => ({ id: p.id, title: p.title, category: p.category, size: Number(p.size), url: `/pdf/${p.id}` })),
  });
});
