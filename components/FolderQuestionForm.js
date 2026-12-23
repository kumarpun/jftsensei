"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import QuestionFields from "@/components/QuestionFields";
import { addFolderQuestion } from "@/app/actions";

// Pop-up to type questions one after another into this folder's set. An empty folder gets a set named after it on the
// first save; the admin is only asked which set when the folder has several.
// It stays open after each save; the page behind is refreshed once, on close.
export default function FolderQuestionForm({ category, folder, sets: initialSets, sections: initialSections, onClose }) {
  const router = useRouter();
  const [sets, setSets] = useState(initialSets);
  const [sections, setSections] = useState(initialSections);
  const [setId, setSetId] = useState(initialSets.length === 1 ? String(initialSets[0].id) : "");
  const [saved, setSaved] = useState(0);
  const [msg, setMsg] = useState(null);
  const [pending, start] = useTransition();
  const picked = sets.find((t) => String(t.id) === setId);

  const close = () => {
    if (pending) return;
    onClose();
    if (saved) router.refresh();
  };

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  // onSubmit instead of a form action: React resets action forms even when the save fails, which would lose the typed question.
  const submit = (e) => {
    e.preventDefault();
    if (pending) return;
    const data = new FormData(e.currentTarget);
    setMsg(null);
    start(async () => {
      let res;
      try {
        res = await addFolderQuestion(data);
      } catch {
        res = { error: "Could not confirm the save. Check the set before trying again." };
      }
      if (!res?.ok) {
        setMsg({ bad: true, text: res?.error || "Could not save the question." });
        return;
      }
      setSets((l) => (l.some((t) => t.id === res.set.id) ? l.map((t) => (t.id === res.set.id ? { ...t, form: false } : t)) : [...l, res.set]));
      setSetId(String(res.set.id));
      const added = String(data.get("section_new") || "").trim();
      if (added) setSections((l) => (l.includes(added) ? l : [...l, added]));
      setSaved((n) => n + 1); // also remounts the fields, empty, for the next question
      setMsg(res.imageFailed
        ? { bad: true, text: `Question saved to "${res.set.title}", but its image was not. Add the image by editing the question in the set.` }
        : { text: `Question saved to "${res.set.title}". Add the next one, or press Done.` });
    });
  };

  return (
    <div className="modal-backdrop edit-backdrop">
      <form onSubmit={submit} className="edit-modal stack" role="dialog" aria-modal="true" aria-label={`Add questions to ${folder}`}>
        <div className="wizard-head">
          <h3>Add questions to {folder}</h3>
          <button type="button" className="sm" onClick={close} disabled={pending} aria-label="Close">✕</button>
        </div>
        <input type="hidden" name="category" value={category} />
        <input type="hidden" name="folder" value={folder} />
        {sets.length > 1 ? (
          <label>Set
            <select name="test_id" required value={setId} onChange={(e) => setSetId(e.target.value)}>
              <option value="">Select set</option>
              {sets.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
            </select>
          </label>
        ) : (
          <input type="hidden" name="test_id" value={setId} />
        )}
        {picked?.form && <div className="muted">This set opens a Google Form now. Once it has a question here, customers take it in the app instead.</div>}
        <QuestionFields key={saved} sections={sections} />
        {msg && <div className={`toast ${msg.bad ? "bad" : "ok"}`} role={msg.bad ? "alert" : "status"} style={{ position: "static" }}>{msg.text}</div>}
        <div className="row">
          <button className="primary" disabled={pending}>{pending ? "Saving…" : "Save question"}</button>
          <button type="button" onClick={close} disabled={pending}>{saved ? "Done" : "Cancel"}</button>
        </div>
      </form>
    </div>
  );
}
