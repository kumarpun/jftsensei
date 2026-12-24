"use client";

import { useEffect, useState, useTransition } from "react";
import { updatePdf } from "@/app/actions";

// Edit a PDF's title and type(s) in a popup. `kinds` is PDF_KINDS; `pdf` is { id, title, kinds: [...] }.
// Leave `kinds` out for a category's PDF: only its title is edited.
export default function PdfEditModal({ kinds, pdf }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && !pending && setOpen(false);
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, pending]);

  function save(formData) {
    setError("");
    if (kinds && !formData.getAll("kind").length) return setError("Pick at least one type.");
    start(async () => {
      const res = await updatePdf(formData);
      if (res?.error) setError(res.error);
      else setOpen(false);
    });
  }

  const close = () => { setOpen(false); setError(""); };

  return (
    <>
      <button type="button" className="sm" onClick={() => setOpen(true)}>Edit</button>
      {open && (
        <div className="modal-backdrop edit-backdrop" role="dialog" aria-modal="true" aria-labelledby={`pdf-edit-${pdf.id}`} onMouseDown={(e) => e.target === e.currentTarget && !pending && close()}>
          <form action={save} className="edit-modal ann-modal">
            <div className="ann-head">
              <h3 id={`pdf-edit-${pdf.id}`}>Edit PDF</h3>
              <button type="button" className="sm" onClick={close} disabled={pending} aria-label="Close">✕</button>
            </div>
            <input type="hidden" name="id" value={pdf.id} />
            <label>Title<input name="title" maxLength={200} defaultValue={pdf.title} required pattern=".*\S.*" title="Title can't be blank" autoFocus /></label>
            {kinds && <fieldset className="pdf-kinds">
              <legend>Show under (pick one or both)</legend>
              {Object.entries(kinds).map(([k, label]) => (
                <label key={k} className="ann-check ann-feature">
                  <input type="checkbox" name="kind" value={k} defaultChecked={pdf.kinds.includes(k)} />
                  <span>{label}</span>
                </label>
              ))}
            </fieldset>}
            {error && <p className="error" role="alert">{error}</p>}
            <div className="ann-actions">
              <button type="button" onClick={close} disabled={pending}>Cancel</button>
              <button type="submit" className="primary" disabled={pending}>{pending ? "Saving…" : "Save"}</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
