"use client";

import { createContext, useEffect, useRef, useState, useTransition } from "react";
import { flushSync } from "react-dom";
import { addQuestion } from "@/app/actions";
import AddQuestionsImport from "@/components/AddQuestionsImport";
import QuestionFields from "@/components/QuestionFields";
import { SectionContext } from "@/components/SectionFilter";
import { subLetter } from "@/lib/sections";
import { loadView, saveView } from "@/lib/viewState";
import { parseYouTubeId } from "@/lib/youtube";
import SectionTabs from "@/components/SectionTabs";
import SetFormLink from "@/components/SetFormLink";
import SetTabs from "@/components/SetTabs";

// Lets the buttons on each question card fill the add form. { duplicate(q), addTo(passageId), pending }
export const DuplicateContext = createContext(null);

const LINK_ICON = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7L12 5" /><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7L12 19" /></svg>
);

// What is typed in the add form, as a question that can fill it again. A picked image file cannot be kept.
function typedQuestion(form, q) {
  const data = new FormData(form);
  return {
    ...(q?.has_image && !data.has("remove_image") ? { id: q.id, has_image: q.has_image, image_url: q.image_url } : null),
    text: data.get("text"),
    section: data.get("section"),
    section_new: data.get("section_new"),
    marks: data.get("marks"),
    video_id: parseYouTubeId(data.get("video") || ""),
    options: ["A", "B", "C", "D"].map((o) => data.get(`option_${o}`)).filter((o) => o !== null),
    correct_option: data.get("correct"),
    feedback: data.get("feedback"),
    feedback_correct: data.get("feedback_correct"),
    // A new shared paragraph. Not "passage": a question that is being copied has that, and the copy only joins it.
    typedPassage: data.has("passage_body")
      ? { instruction: data.get("passage_instruction") ?? "", body: data.get("passage_body"), videoId: data.get("passage_video") ?? "" }
      : null,
  };
}

// The question list (children) with a frozen header holding "+ Add question"; the form opens at the end of the list.
// Adds questions one after another, like Google Forms: after a save the form stays open, empty, for the next one.
// An empty set also offers the other ways to add content. This stays mounted when the first question arrives, so the form does not close.
// passages: [{ id, number, count, section }] of the set's shared paragraphs.
// restore: after a reload, bring back the picked section, the add form and the question that was at the top.
export default function AddQuestionPanel({ testId, formUrl, sections, count, totalMarks, jumps, passages, restore, children }) {
  const [open, setOpen] = useState(false);
  const [fields, setFields] = useState({ key: 0, q: null, draft: false, passageId: null }); // a new key remounts the fields; q is the question being duplicated, if any, or with draft the one typed before a reload; passageId is the shared paragraph the question is for
  const joined = passages.find((p) => p.id === fields.passageId);
  const copy = fields.q && !fields.draft;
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

  useEffect(() => {
    const onHide = () => {
      const body = document.querySelector(".set-popup-body");
      if (!body) return;
      const top = body.getBoundingClientRect().top;
      // A question is remembered, not a scroll position: images load late after a reload and change the heights.
      const cards = [...body.querySelectorAll('[id^="q-"]')].map((el) => ({ id: el.id, box: el.getBoundingClientRect() }));
      const first = body.scrollTop > 0 && (cards.find((c) => c.box.bottom > top + 120) ?? cards.at(-1));
      // A question that is being saved is not kept, or it could be added twice.
      const typed = dirty.current && !pending && form.current ? typedQuestion(form.current, fields.q) : null;
      saveView("set", {
        testId, picked: shown, open, lastSection, passageId: fields.passageId, dirty: Boolean(typed),
        q: typed ?? (pending ? null : fields.q), draft: typed ? !fields.q || fields.draft : fields.draft,
        at: first ? { id: first.id, y: first.box.top - top } : null,
      });
    };
    window.addEventListener("pagehide", onHide);
    return () => window.removeEventListener("pagehide", onHide);
  });

  useEffect(() => {
    if (!restore) return;
    let gone = false;
    queueMicrotask(() => { // after the page is in place, so that flushSync is allowed
      const v = loadView("set");
      if (gone || v?.testId !== testId) return;
      flushSync(() => {
        setPicked(v.picked);
        setLastSection(v.lastSection);
        if (v.open || v.q) setFields((f) => ({ key: f.key + 1, q: v.q, draft: v.draft, passageId: passages.some((p) => p.id === v.passageId) ? v.passageId : null }));
        setOpen(v.open);
      });
      dirty.current = v.dirty;
      const el = v.at && document.getElementById(v.at.id);
      const body = el?.closest(".set-popup-body");
      if (body) body.scrollTop += el.getBoundingClientRect().top - body.getBoundingClientRect().top - v.at.y;
    });
    return () => { gone = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the page has loaded
  }, []);

  // Shows one section (or all) and starts at its first question.
  const pick = (section) => {
    flushSync(() => setPicked(section));
    const first = section === null ? jumps[0] : jumps.find((s) => s.section === section);
    document.getElementById(`section-${first.id}`)?.scrollIntoView({ block: "start" });
  };

  const fill = (q, passageId = null) => {
    dirty.current = false;
    setFields((f) => ({ key: f.key + 1, q, draft: false, passageId }));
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
      <QuestionFields key={fields.key} q={fields.q} sections={sections} passage={fields.q?.typedPassage ?? null} joined={Boolean(fields.passageId)} defaultSection={shown ?? joined?.section ?? lastSection} />
      {msg && <div className={msg.bad ? "error" : "notice"} role={msg.bad ? "alert" : "status"}>{msg.text}</div>}
      <div className="row">
        <button className="primary" disabled={pending}>{pending ? "Adding…" : "Add question"}</button>
        {count > 0 && <button type="button" disabled={pending} onClick={close}>{copy ? "Cancel" : "Done"}</button>}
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
        {jumps.length > 1 && <SectionTabs testId={testId} tabs={jumps} shown={shown} pick={pick} />}
      </div>
      <SectionContext value={shown}>{children}</SectionContext>
      {open && (
        <div className="card" id="q-new">
          <div className="q-head" style={{ marginBottom: 12 }}>
            <span className="q-num">+</span>
            <h3 style={{ margin: "4px 0 0" }}>{copy ? "New question (copy, not saved yet)" : "New question"}</h3>
          </div>
          {manual}
        </div>
      )}
    </DuplicateContext>
  );
}
