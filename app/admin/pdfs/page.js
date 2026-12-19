import { allPdfs, fmtSize } from "@/lib/pdfs";
import { fmtDate } from "@/lib/dates";
import { createPdf, togglePdfVisible, deletePdf } from "@/app/actions";
import SubmitButton from "@/components/SubmitButton";
import ConfirmButton from "@/components/ConfirmButton";

export default async function AdminPdfs() {
  const items = await allPdfs();
  return (
    <>
      <div className="page-head">
        <div>
          <h1>PDFs</h1>
          <p className="muted">Upload PDFs for customers. Shown ones appear on the Free Sets tab.</p>
        </div>
      </div>

      <form action={createPdf} className="card stack" style={{ marginBottom: 16 }}>
        <h3 style={{ margin: 0 }}>Upload PDF</h3>
        <label>
          Title
          <input name="title" maxLength={200} placeholder="Defaults to the file name" />
        </label>
        <label>
          PDF file (max 20 MB)
          <input name="file" type="file" accept="application/pdf,.pdf" required />
        </label>
        <div className="row">
          <SubmitButton className="primary" pendingText="Uploading…">Upload</SubmitButton>
        </div>
      </form>

      <div className="card flush">
        <div className="table-wrap">
          <table>
            <thead><tr><th>PDF</th><th>Status</th><th>Uploaded</th><th /></tr></thead>
            <tbody>
              {items.map((p) => (
                <tr key={p.id}>
                  <td data-label="PDF">
                    <a href={`/pdf/${p.id}`} target="_blank" rel="noopener noreferrer"><strong>📄 {p.title}</strong></a>
                    <div className="muted">{fmtSize(p.size)}</div>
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
                    <form action={deletePdf} style={{ display: "flex", justifyContent: "flex-end" }}>
                      <input type="hidden" name="id" value={p.id} />
                      <ConfirmButton className="sm danger" message={`Delete "${p.title}"?`}>Delete</ConfirmButton>
                    </form>
                  </td>
                </tr>
              ))}
              {items.length === 0 && <tr><td className="empty" colSpan={4}>No PDFs yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
