"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import QuestionFields from "@/components/QuestionFields";
import { addFolderQuestion } from "@/app/actions";
import { subLetter } from "@/lib/sections";

// Pop-up to type questions one after another into a new set in this folder. The first save creates the set (a draft);
// the next questions go to that same set. Questions for an existing set are added from the set itself.
// It stays open after each save; the page behind is refreshed once, on close.
export default function FolderQuestionForm({ category, folder, sections: initialSections, onClose }) {
  const router = useRouter();
  const [sections, setSections] = useState(initialSections);
  const [set, setSet] = useState(null); // { id, title }: the new set, once the first question is saved
  const [lastSection, setLastSection] = useState(""); // the next question starts with the section of the last one
  const [saved, setSaved] = useState(0);
  const [joined, setJoined] = useState(null); // { id, count }: the shared paragraph the next question is for, and its questions so far
  const [msg, setMsg] = useState(null);
  const [pending, start] = useTransition();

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
        res = { error: "Could not confirm the save. Check the folder before trying again." };
      }
      if (!res?.ok) {
        setMsg({ bad: true, text: res?.error || "Could not save the question." });
        return;
      }
      setSet(res.set);
      const added = String(data.get("section_new") || "").trim();
      if (added) setSections((l) => (l.includes(added) ? l : [...l, added]));
      if (data.has("section")) setLastSection(added || data.get("section"));
      setJoined(res.passageId ? { id: res.passageId, count: (joined?.count ?? 0) + 1 } : null);
      setSaved((n) => n + 1); // also remounts the fields, empty, for the next question
      setMsg(res.imageFailed
        ? { bad: true, text: `Question saved to "${res.set.title}", but its image was not. Add the image by editing the question in the set.` }
        : { text: `Question saved to "${res.set.title}". Add the next one${res.passageId ? " for this paragraph" : ""}, or press Done.` });
    });
  };

  return (
    <div className="modal-backdrop edit-backdrop">
      <form onSubmit={submit} className="edit-modal stack" role="dialog" aria-modal="true" aria-label={set ? `Add questions to ${set.title}` : `New set in ${folder}`}>
        <div className="wizard-head">
          <h3>{set ? `Add questions to ${set.title}` : `New set in ${folder}`}</h3>
          <button type="button" className="sm" onClick={close} disabled={pending} aria-label="Close">✕</button>
        </div>
        <input type="hidden" name="category" value={category} />
        <input type="hidden" name="folder" value={folder} />
        {set ? (
          <input type="hidden" name="test_id" value={set.id} />
        ) : (
          <label>Set title<input name="title" required maxLength={200} pattern=".*\S.*" title="Enter a set name" placeholder="e.g. Set 01" autoFocus /></label>
        )}
        {joined && (
          <div className="passage-join">
            <input type="hidden" name="passage_id" value={joined.id} />
            <span><b>Question ({subLetter(joined.count)})</b>, same paragraph</span>
            <button type="button" className="sm" disabled={pending} onClick={() => setJoined(null)}>New number instead</button>
          </div>
        )}
        <QuestionFields key={saved} sections={sections} passage={null} joined={Boolean(joined)} defaultSection={lastSection} />
        {msg && <div className={`toast ${msg.bad ? "bad" : "ok"}`} role={msg.bad ? "alert" : "status"} style={{ position: "static" }}>{msg.text}</div>}
        <div className="row">
          <button className="primary" disabled={pending}>{pending ? "Saving…" : "Save question"}</button>
          <button type="button" onClick={close} disabled={pending}>{saved ? "Done" : "Cancel"}</button>
        </div>
      </form>
    </div>
  );
}
