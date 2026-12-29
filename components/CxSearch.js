"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

// "Search category" box + "All categories" dropdown, as in the mobile app.
// Filters the server-rendered cards inside it: each card carries data-cat (its category label, matched by the
// dropdown) and optionally data-find (extra text the search also matches). Elements with data-search-hide
// (e.g. the PDF tiles) are hidden while a search or filter is active.
// The controls render into the top bar's #cx-topbar-search slot (components/TopBar.js); inline on phones, where that bar is hidden.
export default function CxSearch({ options = [], children }) {
  const [q, setQ] = useState("");
  const [sel, setSel] = useState("");
  const listRef = useRef(null);
  const noneRef = useRef(null);
  const slot = useSyncExternalStore(onResize, findSlot, () => null);

  useEffect(() => {
    const root = listRef.current;
    if (!root) return;
    const query = q.trim().toLowerCase();
    const filtering = Boolean(query || sel);
    let shown = 0;
    root.querySelectorAll("[data-cat]").forEach((el) => {
      const cat = el.dataset.cat || "";
      const text = `${cat} ${el.dataset.find || ""}`.toLowerCase();
      const ok = (!sel || cat === sel) && (!query || text.includes(query));
      el.hidden = !ok;
      if (ok) shown++;
    });
    root.querySelectorAll("[data-search-hide]").forEach((el) => { el.hidden = filtering; });
    if (noneRef.current) noneRef.current.hidden = !(filtering && shown === 0);
  }, [q, sel]);

  const controls = (
    <div className="cx-search" role="search">
      <label className="cx-search-field">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search category" aria-label="Search category" />
        {q && <button type="button" className="cx-search-clear" onClick={() => setQ("")} aria-label="Clear search">✕</button>}
      </label>
      {options.length > 0 && (
        <select className="cx-search-select" value={sel} onChange={(e) => setSel(e.target.value)} aria-label="Filter by category">
          <option value="">All categories</option>
          {options.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      )}
    </div>
  );

  return (
    <>
      {slot ? createPortal(controls, slot) : controls}
      <div ref={listRef} className="cx-search-list">
        {children}
        <p ref={noneRef} className="cx-search-none" hidden>No matching category.</p>
      </div>
    </>
  );
}

const DESKTOP = "(min-width: 960px)"; // same breakpoint as app/customer.css
const onResize = (cb) => {
  const mq = matchMedia(DESKTOP);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
const findSlot = () => (matchMedia(DESKTOP).matches ? document.getElementById("cx-topbar-search") : null);
