"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { addQuestion } from "@/app/actions";
import AddQuestionsImport from "@/components/AddQuestionsImport";
import QuestionFields from "@/components/QuestionFields";
import SetFormLink from "@/components/SetFormLink";
import SetTabs from "@/components/SetTabs";

// Adds questions to a set one after another, like Google Forms: after a save the form stays open, empty, for the next one.
// An empty set also offers the other ways to add content. This stays mounted when the first question arrives, so the form does not close.
export default function AddQuestionPanel({ testId, formUrl, sections, count }) {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(0);
  const [msg, setMsg] = useState(null);
  const [pending, start] = useTransition();
  const form = useRef(null);
  const focusAfter = useRef(null); // question count before the save; the form is focused once the new card is on the page

  useEffect(() => {
    if (focusAfter.current === null || count <= focusAfter.current || !form.current) return;
    focusAfter.current = null;
    form.current.querySelector('textarea[name="text"]')?.focus({ preventScroll: true });
    form.current.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [count, saved]);

  // onSubmit instead of a form action: React resets action forms even when the save fails, which would lose the typed question.
  const submit = (e) => {
    e.preventDefault();
    if (pending) return;
    const data = new FormData(e.currentTarget);
    setMsg(null);
    start(async () => {
      let res;
      try {
        res = await addQuestion(data);
      } catch {
        res = { error: "Could not confirm the save. Check the list before trying again." };
      }
      if (!res?.ok) {
        setMsg({ bad: true, text: res?.error || "Could not save the question." });
        return;
      }
      focusAfter.current = count;
      setOpen(true);
      setSaved((n) => n + 1); // also remounts the fields, empty, for the next question
      setMsg(res.imageFailed
        ? { bad: true, text: "Question saved, but its image was not. Add the image by editing the question." }
        : { text: "Question saved. Add the next one, or press Done." });
    });
  };

  const manual = (
    <form ref={form} onSubmit={submit} className="stack">
      <input type="hidden" name="test_id" value={testId} />
      <QuestionFields key={saved} sections={sections} />
      {msg && <div className={msg.bad ? "error" : "notice"} role={msg.bad ? "alert" : "status"}>{msg.text}</div>}
      <div className="row">
        <button className="primary" disabled={pending}>{pending ? "Adding…" : "Add question"}</button>
        {count > 0 && <button type="button" disabled={pending} onClick={() => { setOpen(false); setMsg(null); }}>Done</button>}
      </div>
    </form>
  );

  if (count === 0) {
    return (
      <div className="card">
        <SetTabs
          ariaLabel="Add questions another way"
          panels={[
            { id: "link", label: "Add Google Form link", node: <SetFormLink testId={testId} url={formUrl} /> },
            { id: "manual", label: "Add question manually", node: manual },
            { id: "script", label: "Generate from script", node: <AddQuestionsImport testId={testId} kind="script" /> },
            { id: "import", label: "Import from Google Form", node: <AddQuestionsImport testId={testId} kind="form" /> },
          ]}
        />
      </div>
    );
  }
  if (!open) return <button type="button" className="primary" onClick={() => setOpen(true)}>+ Add question</button>;
  return (
    <div className="card">
      <div className="q-head" style={{ marginBottom: 12 }}>
        <span className="q-num">{count + 1}</span>
        <h3 style={{ margin: "4px 0 0" }}>New question</h3>
      </div>
      {manual}
    </div>
  );
}
