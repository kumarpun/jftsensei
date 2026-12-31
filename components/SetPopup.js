"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

// Shows a set over the admin list. Closes on ✕, Esc or a click outside by going back in history,
// so the category pop-up and folder behind it stay as they were.
// direct: the page was loaded with the set open, so there may be nothing to go back to; the list is opened instead.
export default function SetPopup({ direct = false, children }) {
  const router = useRouter();
  const root = useRef(null);
  const closing = useRef(false);
  const [hidden, setHidden] = useState(false);

  const close = () => {
    if (closing.current) return; // a second Esc or click must not go back twice
    closing.current = true;
    setHidden(true); // at once: going back can wait for a question that is still being saved
    if (direct) router.replace("/admin", { scroll: false });
    else router.back();
  };

  // Browser "forward" before the pop-up was removed: show it again.
  useEffect(() => {
    const onPop = () => {
      if (!window.location.pathname.startsWith("/admin/tests/")) return;
      closing.current = false;
      setHidden(false);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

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
    <div ref={root} className={`modal-backdrop set-popup${hidden ? " closing" : ""}`} onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="set-popup-panel" role="dialog" aria-modal="true" aria-label="Manage set">
        <button type="button" className="set-popup-close" onClick={close} aria-label="Close">✕</button>
        <div className="set-popup-body" tabIndex={-1}>{children}</div>
      </div>
    </div>
  );
}
