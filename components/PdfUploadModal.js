"use client";

import { useEffect, useState, useTransition } from "react";
import { uploadPresigned } from "@vercel/blob/client";
import { createPdf, createBlobPdf } from "@/app/actions";

// Upload a PDF in a popup, so the table keeps its place.
// `kinds` is PDF_KINDS from lib/pdfs, passed in because that module talks to the database.
// With `useBlob` the browser sends the file straight to Vercel Blob and the server only records its URL;
// without it the file goes through the server action into the database.
// With `category` ({ id, name }) the PDF is added to that category, and `kinds` is not needed.
export default function PdfUploadModal({ kinds, category, useBlob = false, className = "primary", children }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [progress, setProgress] = useState(null);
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
    start(async () => {
      try {
        let res;
        const file = formData.get("file");
        // Same limit as PDF_MAX in lib/pdfs, which the server enforces.
        if (file.size > 12 * 1024 * 1024) throw new Error("File is over 12 MB.");
        if (useBlob) {
          const blob = await uploadPresigned(`pdfs/${file.name}`, file, {
            access: "public",
            handleUploadUrl: "/api/pdf-upload",
            contentType: "application/pdf",
            onUploadProgress: ({ percentage }) => setProgress(Math.round(percentage)),
          });
          res = await createBlobPdf({ title: formData.get("title"), kinds: formData.getAll("kind"), url: blob.url, size: file.size, name: file.name, category: category?.id });
        } else {
          res = await createPdf(formData);
        }
        if (res?.error) throw new Error(res.error);
        setOpen(false);
      } catch (e) {
        setError(e?.message || "Upload failed.");
      } finally {
        setProgress(null);
      }
    });
  }

  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>{children}</button>
      {open && (
        <div className="modal-backdrop edit-backdrop" role="dialog" aria-modal="true" aria-labelledby="pdf-upload-title" onMouseDown={(e) => e.target === e.currentTarget && !pending && setOpen(false)}>
          <form action={save} className="edit-modal ann-modal">
            <div className="ann-head">
              <h3 id="pdf-upload-title">{category ? `Add PDF to ${category.name}` : "Upload PDF"}</h3>
              <button type="button" className="sm" onClick={() => setOpen(false)} disabled={pending} aria-label="Close">✕</button>
            </div>
            <label>Title<input name="title" maxLength={200} placeholder="Defaults to the file name" autoFocus /></label>
            {category ? <input type="hidden" name="category" value={category.id} /> : <fieldset className="pdf-kinds">
              <legend>Show under (pick one or both)</legend>
              {Object.entries(kinds).map(([k, label]) => (
                <label key={k} className="ann-check ann-feature">
                  <input type="checkbox" name="kind" value={k} defaultChecked={k === "learning"} />
                  <span>{label}</span>
                </label>
              ))}
            </fieldset>}
            <label>PDF file (max 12 MB)<input name="file" type="file" accept="application/pdf,.pdf" required /></label>
            {error && <p className="error" role="alert">{error}</p>}
            <div className="ann-actions">
              <button type="button" onClick={() => setOpen(false)} disabled={pending}>Cancel</button>
              <button type="submit" className="primary" disabled={pending}>{pending ? (progress == null ? "Uploading…" : `Uploading ${progress}%`) : "Upload"}</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
