"use client";

import { deletePassage } from "@/app/actions";

// Deletes a whole number: the shared paragraph and all its questions.
export default function DeletePassageButton({ passageId, testId, number, count }) {
  const what = count === 1 ? "its question" : `all ${count} of its questions`;
  return (
    <form action={deletePassage} onSubmit={(e) => { if (!confirm(`Delete number ${number}? The shared paragraph and ${what} will be permanently deleted.`)) e.preventDefault(); }}>
      <input type="hidden" name="id" value={passageId} />
      <input type="hidden" name="test_id" value={testId} />
      <button className="sm danger">Delete whole question ({count})</button>
    </form>
  );
}
