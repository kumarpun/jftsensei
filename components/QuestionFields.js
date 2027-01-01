"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { JFT_SECTIONS, subLetter } from "@/lib/sections";
import { parseYouTubeId } from "@/lib/youtube";
import { deleteSection } from "@/app/actions";
import PassageFields from "@/components/PassageFields";

const OPTS = ["A", "B", "C", "D"];
const BLANK = ["", "", ""]; // options shown for a new question
const IMG_TYPES = "image/png,image/jpeg,image/webp,image/gif";
const IMG_MAX = 4 * 1024 * 1024;

// Both images travel in one request, which the host limits to about 4.5 MB.
function checkImages(form) {
  const { image, passage_image } = form.elements;
  const size = (el) => (el?.matches(":disabled") ? 0 : el?.files[0]?.size ?? 0);
  const shared = size(passage_image) > IMG_MAX; // too large on its own, so the message goes there
  passage_image?.setCustomValidity(shared ? "The image is too large. It can be at most 4 MB." : "");
  image.setCustomValidity(!shared && size(image) + size(passage_image) > IMG_MAX ? "The images are too large. Together they can be at most 4 MB." : "");
}

// Pasting several lines (e.g. "A. x / B. y ✓ / C. z") fills consecutive option fields; a ✓ marks the correct one.
function splitOptions(text) {
  let lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) lines = text.split(/\s(?=[A-DＡ-Ｄ][.．)）]\s*)/).map((l) => l.trim()).filter(Boolean);
  return lines.map((l) => {
    const ticked = /[✓✔]\s*$/.test(l);
    return { text: l.replace(/[✓✔]\s*$/, "").replace(/^[A-DＡ-Ｄ][.．)）]\s*/, "").trim(), ticked };
  });
}

// Options + correct answer with undo/redo history. Consecutive typing in one field is a single undo step.
function optReducer(st, a) {
  const snap = { opts: st.opts, correct: st.correct };
  const push = (next, last = null) => ({ ...next, past: [...st.past, snap].slice(-100), future: [], last });
  switch (a.type) {
    case "type": {
      const next = { opts: st.opts.map((x, j) => (j === a.i ? a.v : x)), correct: st.correct };
      return st.last === a.i ? { ...st, ...next, future: [] } : push(next, a.i);
    }
    case "set": return push({ opts: a.opts, correct: a.correct });
    case "undo": {
      if (!st.past.length) return st;
      const prev = st.past[st.past.length - 1];
      return { ...prev, past: st.past.slice(0, -1), future: [snap, ...st.future], last: null };
    }
    case "redo": {
      if (!st.future.length) return st;
      const [nx, ...rest] = st.future;
      return { ...nx, past: [...st.past, snap], future: rest, last: null };
    }
    case "reset": return { opts: BLANK, correct: 0, past: [], future: [], last: null };
    default: return st;
  }
}

// Google-Form style: tick the radio beside an option to mark it correct; feedback is shown to students in their result review.
// passage: null offers a new shared passage, an object is the question's own (used by passageCount questions), undefined leaves it out.
// onPassage(boolean) reports whether the question has a shared paragraph; one that is open but empty doesn't count.
// actions({ back, shared }): given by the add forms, which then go step by step: "type" (section, single question or shared), "passage"
// (the shared content, only if picked) and "question". It renders the save buttons of the last step; back is the button to the step
// before, or null. All steps stay in the form, so every field keeps its value and is posted.
// defaultSection: the section a new question starts with.
// joined: the number of questions of an existing passage that this is one more question for; it takes their section. 0 for none.
export default function QuestionFields({ q, sections = [], passage, passageCount, onPassage, actions, joined = 0, defaultSection = "" }) {
  const [hasPassage, setHasPassage] = useState(Boolean(passage));
  const [passageFilled, setPassageFilled] = useState(Boolean(passage));
  useEffect(() => onPassage?.(passageFilled), [passageFilled, onPassage]);
  const [passageOpened, setPassageOpened] = useState(Boolean(passage));
  // A copy and a further question of a passage start at the question, a typed one where it was left. An image can't be kept: if there
  // may have been one (no paragraph or video), back to the shared content.
  const [step, setStep] = useState(() => {
    if (!actions) return null;
    if (joined) return "question";
    if (!q) return "type";
    return q.step === "question" && passage && !passage.body && !passage.videoId ? "passage" : q.step ?? "question";
  });
  const [summary, setSummary] = useState(passage?.body || "YouTube video"); // of the shared content, shown with its question
  const shared = hasPassage && passageFilled;
  const on = (...steps) => ({ display: !step || steps.includes(step) ? "contents" : "none" });
  const [section, setSection] = useState(q ? q.section ?? "" : defaultSection);
  const [sections_, setSections] = useState(sections);
  useEffect(() => setSections(sections), [sections]);
  const initial = () => {
    if (!q) return BLANK;
    if (q.options) return q.options; // rows as they were typed, empty ones too
    const o = OPTS.map((k) => q?.[`option_${k.toLowerCase()}`] ?? "").filter(Boolean);
    while (o.length < 2) o.push("");
    return o;
  };
  const [{ opts, correct, past, future }, dispatch] = useReducer(optReducer, null, () => {
    const letters = q?.options ? OPTS : OPTS.filter((k) => q?.[`option_${k.toLowerCase()}`]);
    return { opts: initial(), correct: Math.max(0, letters.indexOf(q?.correct_option ?? "A")), past: [], future: [], last: null };
  });
  const anchor = useRef(null);
  const [newImg, setNewImg] = useState(null);
  const [newImgOk, setNewImgOk] = useState(false); // the picked file is one the server accepts
  const imageInput = useRef(null);
  const [video, setVideo] = useState(q?.video_id ? `https://youtu.be/${q.video_id}` : "");
  const [videoOpen, setVideoOpen] = useState(Boolean(q?.video_id));
  useEffect(() => () => newImg && URL.revokeObjectURL(newImg), [newImg]);
  // React resets the add form after a successful submit; mirror that for the controlled option state.
  useEffect(() => {
    const form = anchor.current?.closest("form");
    const reset = () => { dispatch({ type: "reset" }); setNewImg(null); setNewImgOk(false); setVideo(""); setVideoOpen(false); setSection(""); setFb({ incorrect: "", correct: "" }); };
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  }, []);
  // Closing the paragraph also drops its image.
  useEffect(() => checkImages(anchor.current.closest("form")), [hasPassage]);
  const setOpt = (i, v) => dispatch({ type: "type", i, v });
  const removeOpt = (i) =>
    dispatch({ type: "set", opts: opts.filter((_, j) => j !== i), correct: correct === i ? 0 : correct > i ? correct - 1 : correct });
  const [removeImage, setRemoveImage] = useState(false);
  const [fb, setFb] = useState({ incorrect: q?.feedback ?? "", correct: q?.feedback_correct ?? "" });
  const [fbOpen, setFbOpen] = useState(false);
  const [fbTab, setFbTab] = useState("incorrect");
  const [draft, setDraft] = useState(fb);
  // An image or a video can be the whole question, so the text is then optional (same rule as questionOf on the server).
  const hasMedia = Boolean(parseYouTubeId(video) || newImgOk || (q?.has_image && (newImg || !removeImage)));
  const textOptional = hasMedia || joined || (passage !== undefined && shared);
  const go = (to, withPassage = hasPassage) => {
    const form = anchor.current.closest("form");
    const { passage_body: body, passage_image: image, passage_video: video, passage_instruction: instruction } = form.elements;
    flushSync(() => {
      setHasPassage(withPassage);
      if (withPassage) setPassageOpened(true);
      if (to === "question" && withPassage) setSummary(body.value || (image.files.length ? "Image" : video?.value.trim() ? "YouTube video" : instruction.value));
      setStep(to);
    });
    form.elements[{ type: "section", passage: "passage_body", question: "text" }[to]].focus({ preventScroll: true });
    form.parentElement.scrollTop = 0;
  };
  // Forward only once the fields of this step are valid.
  const next = (to, withPassage) => {
    const fields = [...anchor.current.closest("form").elements].filter((el) => el.checkVisibility());
    if (fields.every((el) => el.reportValidity())) go(to, withPassage);
  };
  const letters = joined ? joined + 1 : 1;
  // Back on "type" nothing is picked yet, so it shows the same steps as a fresh form.
  const names = ["Type", ...(joined || (hasPassage && step !== "type")
    ? ["Shared", ...Array.from({ length: letters }, (_, i) => (letters > 2 ? `(${subLetter(i)})` : `Question (${subLetter(i)})`))]
    : ["Question"])];
  const at = { type: 0, passage: 1, question: names.length - 1 }[step];
  const back = !joined && <button type="button" onClick={() => go(step === "question" && hasPassage ? "passage" : "type")}>Back</button>;
  return (
    <>
      <span ref={anchor} hidden />
      {step && (
        <>
          <input type="hidden" name="step" value={step} />
          <ol className="steps" aria-label="Steps">
            {names.map((name, i) => <li key={name} className={i <= at ? "on" : ""} aria-current={i === at ? "step" : undefined}>{name}</li>)}
          </ol>
        </>
      )}
      <div style={on("type")}>
      {!joined && <div className="stack" style={{ gap: 8 }}>
        <label>Section
          <select name="section" value={section} onChange={(e) => setSection(e.target.value)}>
            <option value="">— No section —</option>
            {sections_.map((s) => <option key={s} value={s}>{JFT_SECTIONS.find((j) => j.value === s)?.label ?? s}</option>)}
            {section && section !== "__new__" && !sections_.includes(section) && <option value={section}>{section}</option>}
            <option value="__new__">+ Add new section…</option>
          </select>
        </label>
        {section === "__new__" && (
          <input name="section_new" required maxLength={100} placeholder="New section name, e.g. Grammar" defaultValue={q?.section_new} autoFocus />
        )}
        {sections_.includes(section) && !JFT_SECTIONS.some((j) => j.value === section) && (
          <div>
            <button
              type="button"
              className="sm danger"
              onClick={async () => {
                if (!confirm(`Delete section "${section}" from the list? Questions already using it keep their section name.`)) return;
                await deleteSection(section);
                setSections((l) => l.filter((x) => x !== section));
                setSection("");
              }}
            >
              Delete this section
            </button>
          </div>
        )}
      </div>}
      {!joined && step && (
        <div className="choice">
          <button type="button" onClick={() => next("question", false)}>Single question<span>Just a question and its options</span></button>
          <button type="button" onClick={() => next("passage", true)}>Multiple questions<span>One text, image or video with questions (a) and (b)</span></button>
        </div>
      )}
      </div>
      {/* Disabled when "Single question" is picked after all: not posted, but still there when "Multiple questions" is picked again. */}
      <fieldset disabled={Boolean(step) && !hasPassage} style={on("passage")}>
        {!joined && passage !== undefined && <PassageFields passage={passage} count={passageCount} accept={IMG_TYPES} open={hasPassage || (Boolean(step) && passageOpened)} onClose={step ? null : () => setHasPassage(false)} onFile={checkImages} onFilled={setPassageFilled} />}
      </fieldset>
      {step === "passage" && (
        <div className="q-actions">
          <div className="row step-bar">
            {back}
            {/* A submit button, so that Enter goes to the next step too. */}
            <button className="primary" formNoValidate onClick={(e) => { e.preventDefault(); next("question", true); }}>Next</button>
          </div>
        </div>
      )}
      <div style={on("question")}>
      {step && shared && <div className="shared-sum"><b>Shared</b><p>{summary}</p></div>}
      <label>{textOptional ? "Question (optional)" : "Question"}<textarea name="text" rows={2} required={!textOptional} defaultValue={q?.text} /></label>
      {/* Everything optional opens from here, so a plain question stays short. */}
      <div className="q-extras">
        {!step && passage !== undefined && !hasPassage && (
          <button type="button" className="sm" title="One paragraph or image with several questions (a), (b)… under one number" onClick={() => setHasPassage(true)}>+ Multiple questions</button>
        )}
        <label className="file-btn" title="PNG, JPG, WebP or GIF, at most 4 MB">{newImg || (q?.has_image && !removeImage) ? "Change image" : "+ Image"}
          <input
            ref={imageInput}
            name="image"
            type="file"
            accept={IMG_TYPES}
            onChange={(e) => {
              const f = e.target.files?.[0];
              setNewImg(f ? URL.createObjectURL(f) : null);
              setNewImgOk(Boolean(f) && IMG_TYPES.split(",").includes(f.type) && f.size <= IMG_MAX);
              checkImages(e.target.form);
            }}
          />
        </label>
        {!videoOpen && <button type="button" className="sm" onClick={() => setVideoOpen(true)}>+ YouTube video</button>}
      </div>
      {videoOpen && (
        <div className="q-video">
          <label>YouTube link
            <input name="video" autoFocus={!q?.video_id} placeholder="https://www.youtube.com/watch?v=..." value={video} onChange={(e) => setVideo(e.target.value)} />
          </label>
          <button type="button" className="opt-del" aria-label="Remove video" onClick={() => { setVideo(""); setVideoOpen(false); }}>×</button>
        </div>
      )}
      {newImg && (
        <div className="row" style={{ gap: 12 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={newImg} alt="New question" style={{ maxHeight: 90, borderRadius: 8 }} />
          {q?.has_image ? <span className="muted">Replaces the current image when you save.</span> : null}
          <button
            type="button"
            className="sm danger"
            onClick={() => {
              imageInput.current.value = "";
              checkImages(imageInput.current.form);
              setNewImg(null);
              setNewImgOk(false);
            }}
          >
            {q?.has_image ? "Undo" : "Remove image"}
          </button>
        </div>
      )}
      {q?.has_image && !newImg ? (
        <div className="row" style={{ gap: 12 }}>
          {removeImage ? (
            <span className="muted">Image will be removed when you save.</span>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={q.image_url || `/img/q/${q.id}`} alt="Current question" style={{ maxHeight: 90, borderRadius: 8 }} />
          )}
          {removeImage && <input type="hidden" name="remove_image" value="1" />}
          <button type="button" className={`sm ${removeImage ? "" : "danger"}`} onClick={() => setRemoveImage((v) => !v)}>
            {removeImage ? "Undo" : "Remove image"}
          </button>
        </div>
      ) : null}

      <div
        className="stack"
        style={{ gap: 8 }}
        onKeyDown={(e) => {
          if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
          const k = e.key.toLowerCase();
          if (k === "z" && !e.shiftKey) { e.preventDefault(); dispatch({ type: "undo" }); }
          else if ((k === "z" && e.shiftKey) || k === "y") { e.preventDefault(); dispatch({ type: "redo" }); }
        }}
      >
        <div className="row between">
          <div className="opt-head">
            <strong>Options <span className="muted">(tick the correct one)</span></strong>
            {(past.length > 0 || future.length > 0) && <span className="undo-redo">
              <button type="button" className="icon-btn" aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!past.length} onClick={() => dispatch({ type: "undo" })}><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z"/></svg></button>
              <button type="button" className="icon-btn" aria-label="Redo" title="Redo (Ctrl+Shift+Z)" disabled={!future.length} onClick={() => dispatch({ type: "redo" })}><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.4 10.6C16.55 8.99 14.15 8 11.5 8c-4.65 0-8.58 3.03-9.96 7.22L3.9 16c1.05-3.19 4.05-5.5 7.6-5.5 1.95 0 3.73.72 5.12 1.88L13 16h9V7l-3.6 3.6z"/></svg></button>
            </span>}
          </div>
          <div className="row" style={{ gap: 8 }}>
            <input name="marks" type="number" min="1" defaultValue={q?.marks ?? 1} aria-label="Points" style={{ width: 60 }} />
            <span className="muted">points</span>
          </div>
        </div>
        {opts.map((text, i) => {
          const o = OPTS[i];
          return (
            <div key={i} className={`opt-row ${correct === i ? "correct" : ""}`}>
              <input
                type="radio"
                name="correct"
                value={o}
                checked={correct === i}
                onChange={() => dispatch({ type: "set", opts, correct: i })}
                aria-label={`Option ${o} is correct`}
                style={{ width: "auto" }}
              />
              <input
                name={`option_${o}`}
                required
                placeholder={`Option ${o}`}
                value={text}
                onChange={(e) => setOpt(i, e.target.value)}
                onPaste={(e) => {
                  const parts = splitOptions(e.clipboardData.getData("text"));
                  if (parts.length < 2) return;
                  e.preventDefault();
                  const next = [...opts];
                  let nc = correct;
                  parts.slice(0, OPTS.length - i).forEach((p, n) => {
                    next[i + n] = p.text;
                    if (p.ticked) nc = i + n;
                  });
                  dispatch({ type: "set", opts: next, correct: nc });
                }}
              />
              {correct === i && <span className="opt-check" aria-hidden="true">✓</span>}
              {opts.length > 2 && (
                <button type="button" className="opt-del" aria-label={`Delete option ${o}`} onClick={() => removeOpt(i)}>×</button>
              )}
            </div>
          );
        })}
        <div className="row" style={{ gap: 20 }}>
          {opts.length < OPTS.length && (
            <button type="button" className="link-btn" onClick={() => dispatch({ type: "set", opts: [...opts, ""], correct })}>+ Add option</button>
          )}
          <button type="button" className="link-btn" title="Shown to students with their result" onClick={() => { setDraft(fb); setFbTab("incorrect"); setFbOpen(true); }}>
            {fb.incorrect || fb.correct ? "Edit feedback ✓" : "+ Feedback"}
          </button>
        </div>
      </div>

      <input type="hidden" name="feedback" value={fb.incorrect} />
      <input type="hidden" name="feedback_correct" value={fb.correct} />

      {fbOpen && (
        <div
          className="modal-backdrop fb-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Add feedback"
          onMouseDown={(e) => e.target === e.currentTarget && setFbOpen(false)}
          onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setFbOpen(false); } }}
        >
          <div className="fb-dialog">
            <h3>Add feedback</h3>
            <div className="fb-tabs" role="tablist">
              {[["incorrect", "Incorrect answers"], ["correct", "Correct answers"]].map(([k, label]) => (
                <button type="button" role="tab" aria-selected={fbTab === k} key={k} className={fbTab === k ? "active" : ""} onClick={() => setFbTab(k)}>{label}</button>
              ))}
            </div>
            <textarea
              key={fbTab}
              autoFocus
              rows={3}
              maxLength={2000}
              placeholder="Enter feedback"
              value={draft[fbTab]}
              onChange={(e) => setDraft((d) => ({ ...d, [fbTab]: e.target.value }))}
            />
            <div className="row" style={{ justifyContent: "flex-end", gap: 8 }}>
              <button type="button" onClick={() => setFbOpen(false)}>Cancel</button>
              <button type="button" className="primary" onClick={() => { setFb(draft); setFbOpen(false); }}>Save</button>
            </div>
          </div>
        </div>
      )}
      </div>
      {step === "question" && actions({ back, shared })}
    </>
  );
}
