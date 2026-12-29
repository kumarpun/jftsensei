"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { duplicateQuestion } from "@/app/actions";

// Copies a question to the end of its set, then scrolls to the copy.
export default function DuplicateQuestionButton({ id, testId }) {
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const copy = useRef(null);

  // Runs on every render: the copy's card appears when the refreshed list arrives.
  useEffect(() => {
    const card = copy.current && document.getElementById(`q-${copy.current}`);
    if (!card) return;
    copy.current = null;
    card.scrollIntoView({ behavior: "smooth", block: "center" });
  });

  const duplicate = () => {
    setFailed(false);
    start(async () => {
      try {
        const res = await duplicateQuestion(id, testId);
        if (res?.id) copy.current = res.id;
        else setFailed(true);
      } catch {
        setFailed(true);
      }
    });
  };

  return (
    <>
      <button type="button" className="sm" title="Duplicate question" disabled={pending} onClick={duplicate}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="8" y="3" width="13" height="14" rx="2" /><path d="M16 21H5a2 2 0 0 1-2-2V8" /></svg>
        {pending ? "Duplicating…" : "Duplicate"}
      </button>
      {failed && <span className="error" role="alert">Could not duplicate. Check the list before trying again.</span>}
    </>
  );
}
