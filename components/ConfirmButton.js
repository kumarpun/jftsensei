"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

// Submit button that asks for confirmation (styled popup) before the surrounding form posts.
// The form is submitted with this button as submitter, so its name/value still reach the action.
export default function ConfirmButton({ message, title = "Are you sure?", confirmLabel, icon, children, ...props }) {
  const btn = useRef(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  function confirm() {
    setOpen(false);
    const b = btn.current;
    b?.form?.requestSubmit(b);
  }

  return (
    <>
      <button {...props} ref={btn} onClick={(e) => { e.preventDefault(); setOpen(true); }}>
        {children}
      </button>
      {open && createPortal(
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="confirm-title" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="modal confirm-modal">
            <div className="modal-icon" aria-hidden="true">
              {icon || <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /></svg>}
            </div>
            <h2 id="confirm-title">{title}</h2>
            <p className="muted">{message}</p>
            <div className="confirm-actions">
              <button type="button" onClick={() => setOpen(false)} autoFocus>Cancel</button>
              <button type="button" className="confirm-yes" onClick={confirm}>{confirmLabel || children}</button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
