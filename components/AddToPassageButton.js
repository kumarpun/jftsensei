"use client";

import { useContext } from "react";
import { DuplicateContext } from "@/components/AddQuestionPanel";

// Opens an empty add form for one more question about this passage.
export default function AddToPassageButton({ passageId }) {
  const { addTo, pending } = useContext(DuplicateContext);
  return <button type="button" className="sm" disabled={pending} onClick={() => addTo(passageId)}>+ Add question to this paragraph</button>;
}
