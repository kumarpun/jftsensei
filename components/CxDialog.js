"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";

// Customer popup with the app's blue band header (icon disc + title). `onClose` runs on Esc and on a backdrop press.
export default function CxDialog({ title, icon, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="bp-dialog">
        <div className="bp-dialog-head">
          <span className="bp-disc">{icon}</span>
          <h2>{title}</h2>
        </div>
        <div className="bp-dialog-body">{children}</div>
      </div>
    </div>,
    document.body
  );
}
