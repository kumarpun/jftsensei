"use client";

import { useContext, useEffect, useState, useTransition } from "react";
import { updateQuestion } from "@/app/actions";
import { DuplicateContext } from "@/components/AddQuestionPanel";
import QuestionFields from "@/components/QuestionFields";
import { subLetter } from "@/lib/sections";

// Edits a question in a popup so the page keeps its scroll position and the admin stays on the same question.
// passageCount: how many questions share this question's passage.
export default function EditQuestionButton({ q, testId, number, sections, passageCount }) {
  const { addTo, showEdited } = useContext(DuplicateContext);
  const [open, setOpen] = useState(false);
  const [hasPassage, setHasPassage] = useState(false); // the form has a shared paragraph, so its number can get more questions
  const [error, setError] = useState(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    // Lock page scroll behind the popup; restore on close/unmount.
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  // onSubmit instead of a form action: React resets action forms even when the save fails, which would lose the edits.
  function save(e) {
    e.preventDefault();
    if (pending) return;
    const data = new FormData(e.currentTarget);
    const addNext = e.nativeEvent.submitter?.value === "next";
    setError(null);
    start(async () => {
      let res;
      try {
        res = await updateQuestion(data);
      } catch {
        res = { error: "Could not confirm the save. Check the question before trying again." };
      }
      if (!res?.ok) {
        setError(res?.error || "Could not save the question.");
        return;
      }
      // As a transition, so the popup closes together with the updated list, not over the old one.
      start(() => {
        setOpen(false);
        if (addNext && res.passageId) addTo(res.passageId);
        else showEdited(q.id, res.section);
      });
    });
  }

  return (
    <>
      <button type="button" className="sm" onClick={() => { setError(null); setOpen(true); }}>Edit</button>
      {open && (
        <div className="modal-backdrop edit-backdrop" role="dialog" aria-modal="true" aria-labelledby={`eq-${q.id}`} onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
          <form onSubmit={save} className="edit-modal stack">
            <div className="row between">
              <h3 id={`eq-${q.id}`}>Edit question {number}</h3>
              <button type="button" className="sm" onClick={() => setOpen(false)} disabled={pending} aria-label="Close">✕</button>
            </div>
            <input type="hidden" name="id" value={q.id} />
            <input type="hidden" name="test_id" value={testId} />
            <QuestionFields q={q} sections={sections} passage={q.passage} passageCount={passageCount} onPassage={setHasPassage} />
            <div className="q-actions stack">
              {error && <div className="error" role="alert">{error}</div>}
              <div className="row">
                <button className="primary" disabled={pending}>{pending ? "Saving…" : "Save changes"}</button>
                {hasPassage && <button value="next" disabled={pending}>Save and add ({subLetter(passageCount ?? 1)})</button>}
                <button type="button" onClick={() => setOpen(false)} disabled={pending}>Cancel</button>
              </div>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
