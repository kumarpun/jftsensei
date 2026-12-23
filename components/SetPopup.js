"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

// Shows a set over the admin list. Closes on ✕, Esc or a click outside by going back in history,
// so the category pop-up and folder behind it stay as they were.
export default function SetPopup({ children }) {
  const router = useRouter();
  const root = useRef(null);
  const closing = useRef(false);

  const close = () => {
    if (closing.current) return; // a second Esc or click must not go back twice
    closing.current = true;
    router.back();
  };

  useEffect(() => {
    root.current?.querySelector(".set-popup-body")?.focus();
  }, []);

  useEffect(() => {
    // Capture phase: runs before a nested dialog (Edit question) handles the same Esc and unmounts itself.
    const onKey = (e) => {
      if (e.key !== "Escape" || root.current?.querySelector(".modal-backdrop")) return;
      close();
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  });

  return (
    <div ref={root} className="modal-backdrop set-popup" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="set-popup-panel" role="dialog" aria-modal="true" aria-label="Manage set">
        <button type="button" className="set-popup-close" onClick={close} aria-label="Close">✕</button>
        <div className="set-popup-body" tabIndex={-1}>{children}</div>
      </div>
    </div>
  );
}
