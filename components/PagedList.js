"use client";

import { Children, useCallback, useState } from "react";
import { createPortal } from "react-dom";

// Shows `size` items per page with Prev/Next below once there are more than `size`.
// Pass `search` (one text per child, same order) to get a search icon that opens a box filtering the items before paging.
// Inside <details>, the icon goes into the summary's `.list-search-slot` when there is one (e.g. beside a folder name).
export default function PagedList({ children, size: initial = 10, className = "", search, searchLabel = "Search sets" }) {
  const all = Children.toArray(children);
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(initial);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const close = () => { setOpen(false); setQ(""); setPage(0); };
  const [slot, setSlot] = useState(null);
  const anchor = useCallback((el) => setSlot(el?.closest("details")?.querySelector(":scope > summary .list-search-slot") ?? null), []);
  const needle = q.trim().toLowerCase();
  const items = search && needle ? all.filter((_, i) => String(search[i] ?? "").toLowerCase().includes(needle)) : all;
  const pages = Math.max(1, Math.ceil(items.length / size));
  const cur = Math.min(page, pages - 1);
  // Clicks/keys here must not toggle the surrounding <details> when the box sits in its summary.
  const box = (
    <span className="list-search" onClick={(e) => { if (e.target !== e.currentTarget) { e.preventDefault(); e.stopPropagation(); } }} onKeyUp={(e) => { if (e.key === " ") e.preventDefault(); }}>
      {open ? (
        <>
          <input type="search" className="sm" autoFocus value={q} placeholder={`${searchLabel}…`} aria-label={searchLabel}
            onChange={(e) => { setQ(e.target.value); setPage(0); }}
            onKeyDown={(e) => { if (e.key === "Escape") close(); }} />
          {needle && <span className="muted">{items.length} of {all.length}</span>}
          <button type="button" className="list-search-btn" aria-label="Close search" title="Close search" onClick={close}>✕</button>
        </>
      ) : (
        <button type="button" className="list-search-btn" aria-label={searchLabel} title={searchLabel}
          onClick={(e) => { const d = e.currentTarget.closest("details"); if (d) d.open = true; setOpen(true); }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        </button>
      )}
    </span>
  );
  // Every page stays mounted (hidden) so a set being dragged survives page flips while hovering Prev/Next.
  return (
    <>
      {search && <span ref={anchor} hidden />}
      {search && all.length > 1 && (slot ? createPortal(box, slot) : box)}
      {needle && items.length === 0 && <p className="muted list-search-none">No matching sets.</p>}
      {Array.from({ length: pages }, (_, i) => (
        <div key={i} className={className} style={i !== cur ? { display: "none" } : undefined}>{items.slice(i * size, i * size + size)}</div>
      ))}
      {items.length > initial && (
        <div className="pager">
          <select className="sm" value={size} aria-label="Page size" onChange={(e) => { setSize(Number(e.target.value)); setPage(0); }}>
            {[10, 20, 50, 100].map((n) => <option key={n} value={n}>{n} / page</option>)}
          </select>
          <button type="button" className="sm" disabled={cur === 0} onClick={() => setPage(cur - 1)}>‹ Prev</button>
          <span className="muted">{cur * size + 1}–{Math.min(items.length, cur * size + size)} of {items.length}</span>
          <button type="button" className="sm" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)}>Next ›</button>
        </div>
      )}
    </>
  );
}
