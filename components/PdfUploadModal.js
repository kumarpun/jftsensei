"use client";

import { useEffect, useState, useTransition } from "react";
import { createPdf } from "@/app/actions";

// Upload a PDF in a popup, so the table keeps its place.
// `kinds` is PDF_KINDS from lib/pdfs, passed in because that module talks to the database.
export default function PdfUploadModal({ kinds, className = "primary", children }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();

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
    start(async () => {
      await createPdf(formData);
      setOpen(false);
    });
  }

  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>{children}</button>
      {open && (
        <div className="modal-backdrop edit-backdrop" role="dialog" aria-modal="true" aria-labelledby="pdf-upload-title" onMouseDown={(e) => e.target === e.currentTarget && !pending && setOpen(false)}>
          <form action={save} className="edit-modal ann-modal">
            <div className="ann-head">
              <h3 id="pdf-upload-title">Upload PDF</h3>
              <button type="button" className="sm" onClick={() => setOpen(false)} disabled={pending} aria-label="Close">✕</button>
            </div>
            <label>Title<input name="title" maxLength={200} placeholder="Defaults to the file name" autoFocus /></label>
            <fieldset className="pdf-kinds">
              <legend>Show under (pick one or both)</legend>
              {Object.entries(kinds).map(([k, label]) => (
                <label key={k} className="ann-check ann-feature">
                  <input type="checkbox" name="kind" value={k} defaultChecked={k === "learning"} />
                  <span>{label}</span>
                </label>
              ))}
            </fieldset>
            <label>PDF file (max 20 MB)<input name="file" type="file" accept="application/pdf,.pdf" required /></label>
            <div className="ann-actions">
              <button type="button" onClick={() => setOpen(false)} disabled={pending}>Cancel</button>
              <button type="submit" className="primary" disabled={pending}>{pending ? "Uploading…" : "Upload"}</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
