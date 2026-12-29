"use client";

import { useContext } from "react";
import { DuplicateContext } from "@/components/AddQuestionPanel";

// Opens the add form filled with a copy of this question. Nothing is saved until the form is.
export default function DuplicateQuestionButton({ q }) {
  const { duplicate, pending } = useContext(DuplicateContext);
  return (
    <button type="button" className="sm" title="Duplicate question" disabled={pending} onClick={() => duplicate(q)}>
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="8" y="3" width="13" height="14" rx="2" /><path d="M16 21H5a2 2 0 0 1-2-2V8" /></svg>
      Duplicate
    </button>
  );
}
