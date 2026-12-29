"use client";

import { startTransition, useActionState, useEffect, useState } from "react";
import { copyCategory, deleteCategory, renameCategory, setCategoryPassMark, setCategoryPrice, setCategoryPublished, setCategoryTime } from "@/app/actions";
import ConfirmButton from "@/components/ConfirmButton";
import DurationFields from "@/components/DurationFields";
import PassMarkFields from "@/components/PassMarkFields";
import { formatDuration } from "@/lib/duration";

// Category settings: default price (sets made paid inside it use it) and time limit and pass mark (every set inside it uses them).
// A 3-dot menu opens a pop-up for each.
export default function CategoryPrice({ category, name, cat, paidCount, total, publishedCount = 0 }) {
  const allPublished = total > 0 && publishedCount === total;
  const [state, action, pending] = useActionState(setCategoryPrice, null);
  const [dismissedAt, setDismissedAt] = useState(0);
  const [menu, setMenu] = useState(false);
  const [up, setUp] = useState(false); // open the menu upward when there is no room below the button
  const [open, setOpen] = useState(false);
  const [seenAt, setSeenAt] = useState(0);
  const [tState, tAction, tPending] = useActionState(setCategoryTime, null);
  const [tDismissedAt, setTDismissedAt] = useState(0);
  const [tOpen, setTOpen] = useState(false);
  const [tSeenAt, setTSeenAt] = useState(0);
  const [pState, pAction, pPending] = useActionState(setCategoryPassMark, null);
  const [pDismissedAt, setPDismissedAt] = useState(0);
  const [pOpen, setPOpen] = useState(false);
  const [pSeenAt, setPSeenAt] = useState(0);
  const [rState, rAction, rPending] = useActionState(renameCategory, null);
  const [rOpen, setROpen] = useState(false);
  const [rSeenAt, setRSeenAt] = useState(0);
  const [rDismissedAt, setRDismissedAt] = useState(0);
  const rToast = rState && rState.at !== rDismissedAt ? rState : null;
  const toast = state && state.at !== dismissedAt ? state : null;
  const tToast = tState && tState.at !== tDismissedAt ? tState : null;

  const pToast = pState && pState.at !== pDismissedAt ? pState : null;

  // Close a pop-up once its save succeeds (adjust state during render, not in an effect).
  if (state && state.at !== seenAt) {
    setSeenAt(state.at);
    if (state.ok) setOpen(false);
  }
  if (rState && rState.at !== rSeenAt) {
    setRSeenAt(rState.at);
    if (rState.ok) setROpen(false);
  }
  if (tState && tState.at !== tSeenAt) {
    setTSeenAt(tState.at);
    if (tState.ok) setTOpen(false);
  }
  if (pState && pState.at !== pSeenAt) {
    setPSeenAt(pState.at);
    if (pState.ok) setPOpen(false);
  }

  useEffect(() => {
    if (!state) return;
    const t = setTimeout(() => setDismissedAt(state.at), 3500);
    return () => clearTimeout(t);
  }, [state]);

  useEffect(() => {
    if (!tState) return;
    const t = setTimeout(() => setTDismissedAt(tState.at), 3500);
    return () => clearTimeout(t);
  }, [tState]);

  useEffect(() => {
    if (!pState) return;
    const t = setTimeout(() => setPDismissedAt(pState.at), 3500);
    return () => clearTimeout(t);
  }, [pState]);

  useEffect(() => {
    if (!rState) return;
    const t = setTimeout(() => setRDismissedAt(rState.at), 3500);
    return () => clearTimeout(t);
  }, [rState]);

  useEffect(() => {
    if (!open && !tOpen && !pOpen && !rOpen) return;
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      setTOpen(false);
      setPOpen(false);
      setROpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, tOpen, pOpen, rOpen]);

  const priced = cat?.price !== null && cat?.price !== undefined;
  const limit = Number(cat?.duration_seconds) || 0;
  return (
    <div className="row" style={{ gap: 8, alignItems: "center", position: "relative" }}>
      <span className={`badge ${priced ? "ok" : ""}`}>
        {priced ? `Price ${Number(cat.price)} · ${cat.days}d · ${paidCount}/${total} sets paid` : "No price set"}
      </span>
      {limit > 0 && <span className="badge">{formatDuration(limit)}</span>}
      {cat?.pass_mark > 0 && <span className="badge">Pass mark {cat.pass_mark}{cat.pass_unit === "percent" ? "%" : ""}</span>}
      {cat?.pass_levels && <span className="badge">Levels {JSON.parse(cat.pass_levels).map((l) => l.name).join(", ")}</span>}
      {total > 0 && (
        <span className={`badge ${allPublished ? "ok" : ""}`}>
          {allPublished ? "Published" : publishedCount === 0 ? "Draft" : `${publishedCount}/${total} published`}
        </span>
      )}
      <button type="button" className="setmenu-btn" aria-haspopup="menu" aria-expanded={menu} aria-label="Category options" onClick={(e) => { setUp(window.innerHeight - e.currentTarget.getBoundingClientRect().bottom < 340); setMenu((m) => !m); }}>⋮</button>
      {menu && (
        <>
          <div className="setmenu-shade" onClick={() => setMenu(false)} />
          <div className={`setmenu-list${up ? " up" : ""}`} role="menu">
            <button type="button" role="menuitem" onClick={() => { setMenu(false); setROpen(true); }}><span className="mi">✎</span>Rename / sub name</button>
            <button type="button" role="menuitem" onClick={() => { setMenu(false); setOpen(true); }}><span className="mi">₹</span>Price / days</button>
            <button type="button" role="menuitem" onClick={() => { setMenu(false); setTOpen(true); }}><span className="mi">⏱</span>Set time limit</button>
            <button type="button" role="menuitem" onClick={() => { setMenu(false); setPOpen(true); }}><span className="mi">✓</span>Pass mark / levels</button>
            {total > 0 && (
              <form action={setCategoryPublished} onSubmit={() => setMenu(false)}>
                <input type="hidden" name="category" value={category} />
                <input type="hidden" name="published" value={allPublished ? "0" : "1"} />
                {allPublished ? (
                  <ConfirmButton
                    role="menuitem"
                    title="Unpublish category?"
                    message={`All ${total} set(s) in "${name}", including sets inside folders, will be hidden from customers.`}
                    confirmLabel="Unpublish"
                    icon={<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10 10 0 0 1 12 20c-7 0-11-8-11-8a18 18 0 0 1 5.06-5.94" /><path d="M9.9 4.24A9 9 0 0 1 12 4c7 0 11 8 11 8a18 18 0 0 1-2.16 3.19" /><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" /><path d="M1 1l22 22" /></svg>}
                  ><span className="mi">◌</span>Unpublish category</ConfirmButton>
                ) : (
                  <button role="menuitem"><span className="mi">●</span>Publish category{publishedCount > 0 ? ` (${total - publishedCount} draft)` : ""}</button>
                )}
              </form>
            )}
            <form action={copyCategory} onSubmit={(e) => { if (!confirm(`Copy "${name}" with all its sets?`)) e.preventDefault(); }}>
              <input type="hidden" name="category" value={category} />
              <button role="menuitem"><span className="mi">⧉</span>Copy category</button>
            </form>
            <div className="menu-sep" />
            <form action={deleteCategory} onSubmit={(e) => { if (!confirm(`Delete category "${name}" and all ${total} set(s) in it, with their questions and results? This cannot be undone.`)) e.preventDefault(); }}>
              <input type="hidden" name="category" value={category} />
              <button role="menuitem" className="menu-danger"><span className="mi">🗑</span>Delete category</button>
            </form>
          </div>
        </>
      )}
      <div className="modal-backdrop edit-backdrop" hidden={!open} onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
        <form action={action} className="wizard" role="dialog" aria-modal="true" aria-label="Category price">
          <div className="wizard-head">
            <h2>Price · {name}</h2>
            <button type="button" className="sm" onClick={() => setOpen(false)} aria-label="Close">✕</button>
          </div>
          <input type="hidden" name="target" value={category} />
          <div className="stack">
            <label>Days<input name="days" type="number" min="1" defaultValue={cat?.days ?? 5} /></label>
            <label>Original price<input name="original_price" type="number" min="0" step="0.01" defaultValue={cat?.original_price ?? ""} /></label>
            <label>Price<input name="price" type="number" min="0" step="0.01" placeholder="No price" defaultValue={cat?.price ?? ""} /></label>
          </div>
          <div className="wizard-actions">
            <button className="primary" disabled={pending}>{pending ? "Saving…" : "Save price"}</button>
          </div>
        </form>
      </div>
      <div className="modal-backdrop edit-backdrop" hidden={!tOpen} onMouseDown={(e) => e.target === e.currentTarget && setTOpen(false)}>
        <form action={tAction} className="wizard" role="dialog" aria-modal="true" aria-label="Category time limit">
          <div className="wizard-head">
            <h2>Time limit · {name}</h2>
            <button type="button" className="sm" onClick={() => setTOpen(false)} aria-label="Close">✕</button>
          </div>
          <input type="hidden" name="target" value={category} />
          <div className="stack">
            <DurationFields seconds={limit} optional />
            <div className="muted">Applies to every set in this category, including sets added later. Leave empty for no limit.</div>
          </div>
          <div className="wizard-actions">
            <button className="primary" disabled={tPending}>{tPending ? "Saving…" : "Save time limit"}</button>
          </div>
        </form>
      </div>
      <div className="modal-backdrop edit-backdrop" hidden={!pOpen} onMouseDown={(e) => e.target === e.currentTarget && setPOpen(false)}>
        {/* Submitted by hand: a form action would reset the typed values when the save is refused. */}
        <form onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => pAction(data)); }} className="wizard" role="dialog" aria-modal="true" aria-label="Category pass mark">
          <div className="wizard-head">
            <h2>Pass mark · {name}</h2>
            <button type="button" className="sm" onClick={() => setPOpen(false)} aria-label="Close">✕</button>
          </div>
          <input type="hidden" name="target" value={category} />
          {pOpen && <PassMarkFields cat={cat} />}
          <div className="wizard-actions">
            <button className="primary" disabled={pPending}>{pPending ? "Saving…" : "Save"}</button>
          </div>
        </form>
      </div>
      <div className="modal-backdrop edit-backdrop" hidden={!rOpen} onMouseDown={(e) => e.target === e.currentTarget && setROpen(false)}>
        <form action={rAction} className="wizard" role="dialog" aria-modal="true" aria-label="Rename category">
          <div className="wizard-head">
            <div>
              <h2>Rename category</h2>
              <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>Choose how this category is labelled for customers.</div>
            </div>
            <button type="button" className="sm" onClick={() => setROpen(false)} aria-label="Close">✕</button>
          </div>
          <input type="hidden" name="target" value={category} />
          <div className="stack">
            <label>Category name
              <input name="name" required maxLength={100} defaultValue={name} autoFocus={rOpen} />
              <span className="field-hint">Shown on free sets.</span>
            </label>
            <label><span>Sub category name <span style={{ fontWeight: 400 }}>(optional)</span></span>
              <input name="sub_name" maxLength={100} defaultValue={cat?.sub_name ?? ""} placeholder="e.g. JFT Full Set (1 week package)" />
              <span className="field-hint">Shown on paid sets and packages. Leave empty to use the category name.</span>
            </label>
          </div>
          <div className="wizard-actions" style={{ justifyContent: "flex-end" }}>
            <button type="button" className="btn" onClick={() => setROpen(false)}>Cancel</button>
            <button className="primary" disabled={rPending}>{rPending ? "Saving…" : "Save"}</button>
          </div>
        </form>
      </div>
      {rToast && (
        <div className={`toast ${rToast.ok ? "ok" : "bad"}`} role="status" aria-live="polite">
          <span className="toast-icon">{rToast.ok ? "✓" : "!"}</span>
          {rToast.message}
        </div>
      )}
      {tToast && (
        <div className={`toast ${tToast.ok ? "ok" : "bad"}`} role="status" aria-live="polite">
          <span className="toast-icon">{tToast.ok ? "✓" : "!"}</span>
          {tToast.message}
        </div>
      )}
      {pToast && (
        <div className={`toast ${pToast.ok ? "ok" : "bad"}`} role="status" aria-live="polite">
          <span className="toast-icon">{pToast.ok ? "✓" : "!"}</span>
          {pToast.message}
        </div>
      )}
      {toast && (
        <div className={`toast ${toast.ok ? "ok" : "bad"}`} role="status" aria-live="polite">
          <span className="toast-icon">{toast.ok ? "✓" : "!"}</span>
          {toast.message}
        </div>
      )}
    </div>
  );
}
