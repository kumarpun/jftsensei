import { allPdfs, fmtSize, PDF_KINDS, pdfKinds, blobEnabled } from "@/lib/pdfs";
import { fmtDate } from "@/lib/dates";
import { togglePdfVisible, deletePdf } from "@/app/actions";
import PdfUploadModal from "@/components/PdfUploadModal";
import ConfirmButton from "@/components/ConfirmButton";
import PdfEditModal from "@/components/PdfEditModal";
import PdfRows from "@/components/PdfRows";

export default async function AdminPdfs() {
  const items = await allPdfs();
  return (
    <>
      <div className="page-head">
        <div>
          <h1>PDFs</h1>
          <p className="muted">Upload learning material or interview questions. Shown ones appear on the Free Sets tab. To add a PDF to one category, open it under Sets.</p>
        </div>
        <PdfUploadModal kinds={PDF_KINDS} useBlob={blobEnabled()}>+ Upload PDF</PdfUploadModal>
      </div>

      <div className="card flush">
        <div className="table-wrap">
          <table>
            <thead><tr><th>PDF</th><th>Type</th><th>Status</th><th>Uploaded</th><th /></tr></thead>
            <PdfRows key={items.map((p) => p.id).join("|")} ids={items.map((p) => p.id)}>
              {items.map((p) => (
                <tr key={p.id}>
                  <td data-label="PDF">
                    <div className="pdf-cell">
                      <span className="pdf-grip" aria-hidden="true" title="Drag to reorder">⠿</span>
                      <div>
                        <a href={`/pdf/${p.id}`} target="_blank" rel="noopener noreferrer"><strong>📄 {p.title}</strong></a>
                        <div className="muted">{fmtSize(p.size)}</div>
                      </div>
                    </div>
                  </td>
                  <td data-label="Type">
                    <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                      {pdfKinds(p.kind).map((k) => <span key={k} className="badge">{PDF_KINDS[k]}</span>)}
                    </div>
                  </td>
                  <td data-label="Status">
                    <div className="row" style={{ gap: 10, flexWrap: "nowrap", alignItems: "center" }}>
                      <form action={togglePdfVisible} style={{ display: "flex" }}>
                        <input type="hidden" name="id" value={p.id} />
                        <button className={`switch${p.visible ? " on" : ""}`} role="switch" aria-checked={!!p.visible} aria-label={p.visible ? "Hide from customers" : "Show to customers"} title={p.visible ? "Shown — click to hide" : "Hidden — click to show"}><span /></button>
                      </form>
                      <span className={p.visible ? "ann-state on" : "ann-state"}>{p.visible ? "Shown" : "Hidden"}</span>
                    </div>
                  </td>
                  <td data-label="Uploaded">{fmtDate(p.created_at)}</td>
                  <td className="actions">
                    <div className="row" style={{ gap: 8, justifyContent: "flex-end", flexWrap: "nowrap" }}>
                      <PdfEditModal kinds={PDF_KINDS} pdf={{ id: p.id, title: p.title, kinds: pdfKinds(p.kind) }} />
                      <form action={deletePdf} style={{ display: "flex" }}>
                        <input type="hidden" name="id" value={p.id} />
                        <ConfirmButton className="sm danger" message={`Delete "${p.title}"?`}>Delete</ConfirmButton>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </PdfRows>
            {items.length === 0 && <tbody><tr><td className="empty" colSpan={5}>No PDFs yet.</td></tr></tbody>}
          </table>
        </div>
      </div>
    </>
  );
}
