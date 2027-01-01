"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import QuestionFields from "@/components/QuestionFields";
import { addFolderQuestion } from "@/app/actions";
import { saveView } from "@/lib/viewState";

// Pop-up to type the first question of a new set in this folder. The save creates the set (a draft), then the set
// opens at that question (see AddQuestionPanel); more questions are added there, also the next one of a shared paragraph.
export default function FolderQuestionForm({ category, folder, sections, onClose }) {
  const router = useRouter();
  const [error, setError] = useState(null);
  const [pending, start] = useTransition();

  const close = () => {
    if (!pending) onClose();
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
    const addNext = e.nativeEvent.submitter?.value === "next";
    setError(null);
    start(async () => {
      let res;
      try {
        res = await addFolderQuestion(data);
      } catch {
        res = { error: "Could not confirm the save. Check the folder before trying again." };
      }
      if (!res?.ok) {
        setError(res?.error || "Could not save the question.");
        return;
      }
      if (res.imageFailed) alert("Question saved, but its image was not. Add the image by editing the question.");
      saveView("added", { testId: res.setId, id: res.id, addTo: addNext ? res.passageId : null });
      onClose();
      router.push(`/admin/tests/${res.setId}`, { scroll: false });
      router.refresh(); // the list behind the set shows the new set too
    });
  };

  return (
    <div className="modal-backdrop edit-backdrop">
      <form onSubmit={submit} className="edit-modal stack" role="dialog" aria-modal="true" aria-label={`New set in ${folder}`}>
        <div className="wizard-head">
          <h3>New set in {folder}</h3>
          <button type="button" className="sm" onClick={close} disabled={pending} aria-label="Close">✕</button>
        </div>
        <input type="hidden" name="category" value={category} />
        <input type="hidden" name="folder" value={folder} />
        <label>Set title<input name="title" required maxLength={200} pattern=".*\S.*" title="Enter a set name" placeholder="e.g. Set 01" autoFocus /></label>
        <QuestionFields sections={sections} passage={null} defaultSection="" actions={({ back, shared }) => (
          <div className="q-actions stack">
            {error && <div className="toast bad" role="alert" style={{ position: "static" }}>{error}</div>}
            <div className="row step-bar">
              {back}
              <button className="primary" disabled={pending}>{pending ? "Saving…" : "Save question"}</button>
              {shared && <button value="next" disabled={pending}>Save and add (b)</button>}
            </div>
          </div>
        )} />
      </form>
    </div>
  );
}
