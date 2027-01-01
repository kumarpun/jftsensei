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

// Lets the buttons on each question card fill the add form. { duplicate(q), addTo(passageId), showEdited(id, section), pending }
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
    step: data.get("step"),
  };
}

// A green outline that fades out in 2 seconds.
const highlight = (el) => el.animate([{ boxShadow: "0 0 0 3px var(--ok)" }, { boxShadow: "0 0 0 3px transparent" }], { duration: 2000, easing: "ease-in" });

// The question list (children) with a frozen header holding "+ Add question"; the form opens in a pop-up over the list.
// After a save the pop-up closes and the list scrolls to the new question, or it stays open for the next question of the same paragraph.
// An empty set also offers the other ways to add content.
// passages: [{ id, number, count, section }] of the set's shared paragraphs.
// restore: after a reload, bring back the picked section, the add form and the question that was at the top.
export default function AddQuestionPanel({ testId, formUrl, sections, count, totalMarks, jumps, passages, restore, children }) {
  const [open, setOpen] = useState(false);
  const [fields, setFields] = useState({ key: 0, q: null, draft: false, passageId: null }); // a new key remounts the fields; q is the question being duplicated, if any, or with draft the one typed before a reload; passageId is the shared paragraph the question is for
  const joined = passages.find((p) => p.id === fields.passageId);
  const copy = fields.q && !fields.draft;
  const [error, setError] = useState(null);
  const [pending, start] = useTransition();
  const [picked, setPicked] = useState(null); // section to show; null is all
  const shown = jumps.length > 1 && jumps.some((s) => s.section === picked) ? picked : null; // back to all when the picked section has no questions left
  const [lastSection, setLastSection] = useState(""); // the next new question starts with the section of the last one
  const form = useRef(null);
  const dirty = useRef(false); // something was typed since the fields were last filled or emptied
  const popup = open && count > 0; // an empty set shows the form on the page itself

  // Ready to type when the pop-up opens.
  useEffect(() => {
    if (!popup) return;
    const { text, passage_body, section } = form.current.elements;
    [text, passage_body, section].find((el) => el?.checkVisibility()).focus({ preventScroll: true });
    form.current.parentElement.scrollTop = 0;
  }, [popup, fields]);

  const added = useRef(null); // id of a question that was just added and is still to be shown
  // Added from the folder menu, which then opened this set.
  useEffect(() => {
    const v = loadView("added");
    if (v?.testId !== testId) return;
    saveView("added", null);
    if (!v.addTo) {
      added.current = v.id;
      return;
    }
    // "Save and add (b)": on to the next question of its paragraph.
    queueMicrotask(() => {
      added.current = v.id;
      setFields((f) => ({ key: f.key + 1, q: null, draft: false, passageId: v.addTo }));
      setOpen(true);
    });
  }, [testId]);
  const [edited, setEdited] = useState(null); // { id } of a question that was just edited; state, so that it arrives together with the updated list
  // After every render: the new question is in the list only once the refreshed page has arrived. Not while the pop-up covers it.
  useEffect(() => {
    if (popup) return;
    const el = added.current && document.getElementById(`q-${added.current}`);
    if (!el) return;
    added.current = null;
    el.scrollIntoView({ block: "start" });
    highlight(el);
  });
  // An edited question is highlighted too, but the list only scrolls if it is out of view.
  useEffect(() => {
    const el = edited && document.getElementById(`q-${edited.id}`);
    if (!el) return;
    el.scrollIntoView({ block: "nearest" });
    highlight(el);
  }, [edited]);

  useEffect(() => {
    const onHide = () => {
      const body = document.querySelector(".set-popup-body");
      if (!body) return;
      const top = body.getBoundingClientRect().top;
      // A question is remembered, not a scroll position: images load late after a reload and change the heights.
      const cards = [...body.querySelectorAll('[id^="q-"]:not(#q-new)')].map((el) => ({ id: el.id, box: el.getBoundingClientRect() }));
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
  const openWith = (q, passageId) => {
    setError(null);
    fill(q, passageId);
    setOpen(true);
  };

  // Copies a question into the add form; nothing is saved until "Save" is pressed. A copy stays with its paragraph.
  const duplicate = (q) => openWith(q, q.passage_id);
  const addTo = (passageId) => openWith(null, passageId);
  const showEdited = (id, section) => {
    if (section !== shown) setPicked(null); // moved to another section: show it too
    setEdited({ id });
  };

  const close = () => {
    if (pending || (dirty.current && !confirm("Discard the question you typed?"))) return;
    setOpen(false);
    setError(null);
    fill(null);
  };

  // On window, so that Esc in the feedback dialog, which stops the event, closes only that dialog. Esc while typing Japanese cancels the conversion.
  useEffect(() => {
    if (!popup) return;
    const onKey = (e) => e.key === "Escape" && !e.isComposing && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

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
        res = await addQuestion(data);
      } catch {
        res = { error: "Could not confirm the save. Check the list before trying again." };
      }
      if (!res?.ok) {
        setError(res?.error || "Could not save the question.");
        return;
      }
      if (data.has("section")) setLastSection(String(data.get("section_new") || "").trim() || data.get("section"));
      if ((fields.passageId ? joined?.section : data.get("section")) !== shown) setPicked(null); // the new question is in another section: show it too
      added.current = res.id;
      setOpen(addNext);
      fill(null, addNext ? res.passageId : null);
      if (res.imageFailed) alert("Question saved, but its image was not. Add the image by editing the question.");
    });
  };

  const manual = (
    <form ref={form} onSubmit={submit} onChange={() => { dirty.current = true; }} className={popup ? "edit-modal stack" : "stack"}>
      {popup && (
        <div className="row between">
          <h3 id="new-q-title">{copy ? "New question (copy, not saved yet)" : "New question"}</h3>
          <button type="button" className="sm" onClick={close} disabled={pending} aria-label="Close">✕</button>
        </div>
      )}
      <input type="hidden" name="test_id" value={testId} />
      {fields.q?.has_image ? <input type="hidden" name="image_from" value={fields.q.id} /> : null}
      {fields.passageId && (
        <div className="passage-join">
          <input type="hidden" name="passage_id" value={fields.passageId} />
          <span>{joined ? <><b>Number {joined.number} – question ({subLetter(joined.count)})</b>, same paragraph</> : "Next question, same paragraph"}</span>
          <button type="button" className="sm" disabled={pending} onClick={() => setFields((f) => ({ ...f, passageId: null }))}>New number instead</button>
        </div>
      )}
      <QuestionFields key={fields.key} q={fields.q} sections={sections} passage={fields.q?.typedPassage ?? null} joined={fields.passageId ? joined?.count ?? 1 : 0} defaultSection={shown ?? joined?.section ?? lastSection} actions={({ back, shared }) => (
        <div className="q-actions stack">
          {error && <div className="error" role="alert">{error}</div>}
          {/* "Save" comes before "Save and add" here, as Enter presses the first submit button. */}
          <div className="row step-bar">
            {back || <button type="button" disabled={pending} onClick={close}>Cancel</button>}
            <button className="primary" disabled={pending}>{pending ? "Saving…" : "Save"}</button>
            {(shared || fields.passageId) && <button value="next" disabled={pending}>Save and add ({subLetter(fields.passageId ? (joined?.count ?? 1) + 1 : 1)})</button>}
          </div>
        </div>
      )} />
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
    <DuplicateContext value={{ duplicate, addTo, showEdited, pending }}>
      <div className="set-head">
        <h2>Questions</h2>
        <span className="badge set-total">Total marks: {totalMarks}</span>
        <button type="button" className="primary" onClick={() => setOpen(true)}>+ Add question</button>
        {jumps.length > 1 && <SectionTabs testId={testId} tabs={jumps} shown={shown} pick={pick} />}
      </div>
      <SectionContext value={shown}>{children}</SectionContext>
      {popup && (
        <div className="modal-backdrop edit-backdrop" id="q-new" role="dialog" aria-modal="true" aria-labelledby="new-q-title">
          {manual}
        </div>
      )}
    </DuplicateContext>
  );
}
