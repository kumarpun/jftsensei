"use client";

import { createContext, useEffect, useRef, useState, useTransition } from "react";
import { flushSync } from "react-dom";
import { addQuestion } from "@/app/actions";
import AddQuestionsImport from "@/components/AddQuestionsImport";
import QuestionFields from "@/components/QuestionFields";
import { SectionContext } from "@/components/SectionFilter";
import { subLetter } from "@/lib/sections";
import SetFormLink from "@/components/SetFormLink";
import SetTabs from "@/components/SetTabs";

// Lets the buttons on each question card fill the add form. { duplicate(q), addTo(passageId), pending }
export const DuplicateContext = createContext(null);

const LINK_ICON = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7L12 5" /><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7L12 19" /></svg>
);

// The question list (children) with a frozen header holding "+ Add question"; the form opens at the end of the list.
// Adds questions one after another, like Google Forms: after a save the form stays open, empty, for the next one.
// An empty set also offers the other ways to add content. This stays mounted when the first question arrives, so the form does not close.
// passages: [{ id, number, count, section }] of the set's shared paragraphs.
export default function AddQuestionPanel({ testId, formUrl, sections, count, totalMarks, jumps, passages, children }) {
  const [open, setOpen] = useState(false);
  const [fields, setFields] = useState({ key: 0, q: null, passageId: null }); // a new key remounts the fields; q is the question being duplicated, if any; passageId is the shared paragraph the question is for
  const joined = passages.find((p) => p.id === fields.passageId);
  const [msg, setMsg] = useState(null);
  const [pending, start] = useTransition();
  const [picked, setPicked] = useState(null); // section to show; null is all
  const shown = jumps.length > 1 && jumps.some((s) => s.section === picked) ? picked : null; // back to all when the picked section has no questions left
  const [lastSection, setLastSection] = useState(""); // the next new question starts with the section of the last one
  const form = useRef(null);
  const dirty = useRef(false); // something was typed since the fields were last filled or emptied
  const focusAfter = useRef(null); // question count before the save; the form is focused once the new card is on the page

  const focusForm = () => {
    form.current?.querySelector('textarea[name="text"]')?.focus({ preventScroll: true });
    // Not smooth: lazy images load while a smooth scroll passes them and push the form down, so it stops short in a long list.
    form.current?.closest(".card").scrollIntoView({ behavior: "instant", block: "start" });
  };

  useEffect(() => {
    if (open && focusAfter.current === null) focusForm();
  }, [open, fields]);

  useEffect(() => {
    if (focusAfter.current === null || count <= focusAfter.current || !form.current) return;
    focusAfter.current = null;
    focusForm();
  }, [count, fields]);

  // Shows one section (or all) and starts at its first question.
  const pick = (section) => {
    flushSync(() => setPicked(section));
    const first = section === null ? jumps[0] : jumps.find((s) => s.section === section);
    document.getElementById(`section-${first.id}`)?.scrollIntoView({ block: "start" });
  };

  const fill = (q, passageId = null) => {
    dirty.current = false;
    setFields((f) => ({ key: f.key + 1, q, passageId }));
  };

  // Fills and opens the form for a button on a card.
  const openWith = (q, passageId, question) => {
    if (open && dirty.current && !confirm(question)) return;
    focusAfter.current = null;
    setMsg(null);
    fill(q, passageId);
    setOpen(true);
  };

  // Copies a question into the add form; nothing is saved until "Add question" is pressed. A copy stays with its paragraph.
  const duplicate = (q) => openWith(q, q.passage_id, "Replace the unsaved question in the form with this copy?");
  const addTo = (passageId) => openWith(null, passageId, "Discard the unsaved question in the form?");

  // The button in the header: a plain new question, unless something is being typed.
  const addNew = () => {
    if (!open) setOpen(true);
    else if (fields.passageId && !dirty.current) fill(null);
    else focusForm();
  };

  const close = () => {
    setOpen(false);
    setMsg(null);
    fill(null);
  };

  // The "saved" notice goes away by itself; errors stay until the next save.
  useEffect(() => {
    if (!msg || msg.bad) return;
    const t = setTimeout(() => setMsg(null), 5000);
    return () => clearTimeout(t);
  }, [msg]);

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
      if (data.has("section")) setLastSection(String(data.get("section_new") || "").trim() || data.get("section"));
      if ((fields.passageId ? joined?.section : data.get("section")) !== shown) setPicked(null); // the new question is in another section: show it too
      setOpen(true);
      fill(null, res.passageId); // empty fields for the next question, about the same paragraph if there is one
      setMsg(res.imageFailed
        ? { bad: true, text: "Question saved, but its image was not. Add the image by editing the question." }
        : { text: res.passageId ? "Question saved. Add the next one for this paragraph, or press Done." : "Question saved. Add the next one, or press Done." });
    });
  };

  const manual = (
    <form ref={form} onSubmit={submit} onChange={() => { dirty.current = true; }} className="stack">
      <input type="hidden" name="test_id" value={testId} />
      {fields.q?.has_image ? <input type="hidden" name="image_from" value={fields.q.id} /> : null}
      {fields.passageId && (
        <div className="passage-join">
          <input type="hidden" name="passage_id" value={fields.passageId} />
          <span>{joined ? <><b>Number {joined.number} – question ({subLetter(joined.count)})</b>, same paragraph</> : "Next question, same paragraph"}</span>
          <button type="button" className="sm" disabled={pending} onClick={() => setFields((f) => ({ ...f, passageId: null }))}>New number instead</button>
        </div>
      )}
      <QuestionFields key={fields.key} q={fields.q} sections={sections} passage={null} joined={Boolean(fields.passageId)} defaultSection={shown ?? joined?.section ?? lastSection} />
      {msg && <div className={msg.bad ? "error" : "notice"} role={msg.bad ? "alert" : "status"}>{msg.text}</div>}
      <div className="row">
        <button className="primary" disabled={pending}>{pending ? "Adding…" : "Add question"}</button>
        {count > 0 && <button type="button" disabled={pending} onClick={close}>{fields.q ? "Cancel" : "Done"}</button>}
      </div>
    </form>
  );

  if (count === 0) {
    return (
      <div className="card">
        <SetTabs
          ariaLabel="Add questions another way"
          initial={formUrl ? "link" : "manual"}
          panels={[
            { id: "manual", label: "Add question manually", node: manual },
            { id: "link", label: "Add Google Form link", icon: LINK_ICON, node: <SetFormLink testId={testId} url={formUrl} /> },
            { id: "script", label: "Generate from script", node: <AddQuestionsImport testId={testId} kind="script" /> },
            { id: "import", label: "Import from Google Form", node: <AddQuestionsImport testId={testId} kind="form" /> },
          ]}
        />
      </div>
    );
  }
  return (
    <DuplicateContext value={{ duplicate, addTo, pending }}>
      <div className="set-head">
        <h2>Questions</h2>
        <span className="badge set-total">Total marks: {totalMarks}</span>
        <button type="button" className="primary" onClick={addNew}>+ Add question</button>
        {jumps.length > 1 && (
          <nav className="q-jump" aria-label="Show section">
            <button type="button" className={`sm ${shown === null ? "primary" : ""}`} aria-pressed={shown === null} onClick={() => pick(null)}>All</button>
            {jumps.map((s) => (
              <button type="button" className={`sm ${shown === s.section ? "primary" : ""}`} aria-pressed={shown === s.section} key={s.section} onClick={() => pick(s.section)}>{s.name}</button>
            ))}
          </nav>
        )}
      </div>
      <SectionContext value={shown}>{children}</SectionContext>
      {open && (
        <div className="card">
          <div className="q-head" style={{ marginBottom: 12 }}>
            <span className="q-num">+</span>
            <h3 style={{ margin: "4px 0 0" }}>{fields.q ? "New question (copy, not saved yet)" : "New question"}</h3>
          </div>
          {manual}
        </div>
      )}
    </DuplicateContext>
  );
}
