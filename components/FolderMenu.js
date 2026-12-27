"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import AddSetsToFolder from "@/components/AddSetsToFolder";
import ManualSetWizard from "@/components/ManualSetWizard";
import FolderQuestionForm from "@/components/FolderQuestionForm";
import SubmitButton from "@/components/SubmitButton";
import { copyFolder, deleteFolder, moveFolder, renameFolder, setFolderPublished } from "@/app/actions";

// 3-dot menu for a folder: rename it, copy it, move it to another category, manage which sets are inside, create a new set in it, type questions into it,
// publish/unpublish all its sets at once, or delete it.
export default function FolderMenu({ category, categoryName, folder, sets, sections, count, published = 0, paid = 0, categories = [] }) {
  const allPublished = count > 0 && published === count;
  const [menu, setMenu] = useState(false);
  const [manage, setManage] = useState(false);
  const [adding, setAdding] = useState(false);
  const [asking, setAsking] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [moving, setMoving] = useState(false);
  const [to, setTo] = useState("");
  // Set while a move is running. The page refresh that follows a move removes this menu from the old category; only then
  // is the pop-up switched to the new category, so the dialog covers the wait and the folder is already in its new place.
  const moved = useRef(null);
  useEffect(() => () => {
    if (!moved.current) return;
    const card = (id) => document.querySelector(`.cat-wrap[data-cat-id="${id}"] > .cat-card`);
    const here = card(moved.current.from);
    const there = card(moved.current.to);
    if (here) here.open = false;
    if (!there) return;
    const group = there.closest(".cat-group");
    if (group) group.open = true;
    there.open = true;
    const row = [...there.querySelectorAll(".folder-card")].find((f) => f.dataset.dropFolder === moved.current.folder);
    row?.scrollIntoView({ block: "center" });
    row?.animate([{ boxShadow: "0 0 0 3px var(--ok)" }, { boxShadow: "0 0 0 3px transparent" }], { duration: 2000, easing: "ease-in" });
  }, []);
  const targets = categories.filter((c) => c.id !== category);
  const [mState, mAction, mPending] = useActionState(async (_prev, formData) => {
    moved.current = { from: category, to: formData.get("to"), folder };
    const res = await moveFolder(formData);
    if (!res.ok) moved.current = null;
    return res;
  }, null);
  const [rState, rAction, rPending] = useActionState(renameFolder, null);
  const [seenAt, setSeenAt] = useState(0);
  const [dismissedAt, setDismissedAt] = useState(0);
  // Close the pop-up once the save succeeds (adjust state during render, not in an effect).
  if (rState && rState.at !== seenAt) {
    setSeenAt(rState.at);
    if (rState.ok) setRenaming(false);
  }
  const toast = rState && rState.at !== dismissedAt ? rState : null;
  useEffect(() => {
    if (!rState) return;
    const t = setTimeout(() => setDismissedAt(rState.at), 3500);
    return () => clearTimeout(t);
  }, [rState]);
  return (
    <div style={{ position: "relative" }}>
      <button type="button" className="setmenu-btn" aria-haspopup="menu" aria-expanded={menu} aria-label="Folder options" onClick={() => setMenu((m) => !m)}>⋮</button>
      {menu && (
        <>
          <div className="setmenu-shade" onClick={() => setMenu(false)} />
          <div className="setmenu-list" role="menu">
            <button type="button" role="menuitem" onClick={() => { setMenu(false); setRenaming(true); }}>Rename folder</button>
            <form action={async (formData) => { await copyFolder(formData); setMenu(false); }}>
              <input type="hidden" name="category" value={category} />
              <input type="hidden" name="folder" value={folder} />
              <SubmitButton role="menuitem" pendingText="Copying…">Copy folder</SubmitButton>
            </form>
            {targets.length > 0 && <button type="button" role="menuitem" onClick={() => { setMenu(false); setMoving(true); }}>Move to category</button>}
            <button type="button" role="menuitem" onClick={() => { setMenu(false); setManage(true); }}>Manage sets</button>
            <button type="button" role="menuitem" onClick={() => { setMenu(false); setAdding(true); }}>Add set</button>
            <button type="button" role="menuitem" onClick={() => { setMenu(false); setAsking(true); }}>Add questions manually</button>
            {count > 0 && (
              <form
                action={setFolderPublished}
                onSubmit={(e) => {
                  if (allPublished && !confirm(`Unpublish folder "${folder}"? Its ${count} set(s) will be hidden from customers.`)) e.preventDefault();
                  else setMenu(false);
                }}
              >
                <input type="hidden" name="category" value={category} />
                <input type="hidden" name="folder" value={folder} />
                <input type="hidden" name="published" value={allPublished ? "0" : "1"} />
                <button role="menuitem">{allPublished ? "Unpublish folder" : "Publish folder"}</button>
              </form>
            )}
            <form
              action={deleteFolder}
              onSubmit={(e) => {
                if (!confirm(`Delete folder "${folder}"? Its ${count} set(s), with their questions and attempts, will be permanently deleted.`)) e.preventDefault();
              }}
            >
              <input type="hidden" name="category" value={category} />
              <input type="hidden" name="folder" value={folder} />
              <button role="menuitem" className="menu-danger">Delete folder</button>
            </form>
          </div>
        </>
      )}
      <div className="modal-backdrop edit-backdrop" hidden={!renaming} onMouseDown={(e) => e.target === e.currentTarget && setRenaming(false)}>
        <form action={rAction} className="wizard" role="dialog" aria-modal="true" aria-label="Rename folder">
          <div className="wizard-head">
            <h2>Rename folder</h2>
            <button type="button" className="sm" onClick={() => setRenaming(false)} aria-label="Close">✕</button>
          </div>
          <input type="hidden" name="category" value={category} />
          <input type="hidden" name="folder" value={folder} />
          <label>Folder name
            <input name="name" required maxLength={100} defaultValue={folder} autoFocus={renaming} />
          </label>
          {rState && !rState.ok && <div className="toast bad" role="alert" style={{ position: "static" }}>{rState.message}</div>}
          <div className="wizard-actions" style={{ justifyContent: "flex-end" }}>
            <button type="button" className="btn" onClick={() => setRenaming(false)}>Cancel</button>
            <button className="primary" disabled={rPending}>{rPending ? "Saving…" : "Save"}</button>
          </div>
        </form>
      </div>
      {moving && (
        <div className="modal-backdrop edit-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setMoving(false)}>
          <form action={mAction} className="wizard" role="dialog" aria-modal="true" aria-label={`Move folder ${folder}`}>
            <div className="wizard-head">
              <h2>Move folder</h2>
              <button type="button" className="sm" onClick={() => setMoving(false)} aria-label="Close">✕</button>
            </div>
            <input type="hidden" name="category" value={category} />
            <input type="hidden" name="folder" value={folder} />
            <label>Move &quot;{folder}&quot; ({count} {count === 1 ? "set" : "sets"}) to
              <select name="to" required value={to} onChange={(e) => setTo(e.target.value)} autoFocus>
                <option value="" disabled>Choose a category</option>
                {targets.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            {paid > 0 && <p className="muted">{paid} paid {paid === 1 ? "set" : "sets"} in this folder will take the new category&apos;s price, if it has one. Customers who bought all of &quot;{categoryName}&quot; will lose access to {paid === 1 ? "it" : "them"}.</p>}
            {mState && !mState.ok && <div className="toast bad" role="alert" style={{ position: "static" }}>{mState.message}</div>}
            <div className="wizard-actions" style={{ justifyContent: "flex-end" }}>
              <button type="button" className="btn" onClick={() => setMoving(false)}>Cancel</button>
              <button className="primary" disabled={mPending}>{mPending ? "Moving…" : "Move"}</button>
            </div>
          </form>
        </div>
      )}
      {toast?.ok && (
        <div className="toast ok" role="status" aria-live="polite">
          <span className="toast-icon">✓</span>{toast.message}
        </div>
      )}
      <AddSetsToFolder category={category} categoryName={categoryName} folder={folder} sets={sets} open={manage} setOpen={setManage} hideTrigger />
      <ManualSetWizard kind="set" category={category} categoryName={categoryName} folder={folder} open={adding} setOpen={setAdding} hideTrigger />
      {asking && <FolderQuestionForm category={category} folder={folder} sets={sets.filter((t) => t.folder === folder)} sections={sections} onClose={() => setAsking(false)} />}
    </div>
  );
}
