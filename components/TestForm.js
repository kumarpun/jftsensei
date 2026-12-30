"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import BuyIcon from "@/components/BuyIcon";
import { subLetter, toItems } from "@/lib/sections";

const SECTION_SIZE = 12;
const OPTIONS = ["A", "B", "C", "D"];

export default function TestForm({ action, testId, title, candidate, seconds, questions, backHref }) {
  const router = useRouter();
  const formRef = useRef(null);
  const navRef = useRef(null);
  const mainRef = useRef(null);
  const confirmed = useRef(false);
  const timeUp = useRef(false);
  const submitLock = useRef(false);
  const [left, setLeft] = useState(seconds);
  const [answered, setAnswered] = useState({});
  const [cur, setCur] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [showTimeUp, setShowTimeUp] = useState(false);
  const [ask, setAsk] = useState(null); // open question: "finish" | "leave"
  const [zoom, setZoom] = useState(null); // { src, alt } of the image shown enlarged

  useEffect(() => {
    if (!(seconds > 0)) return;
    const end = Date.now() + seconds * 1000;
    const t = setInterval(() => {
      const remaining = Math.max(0, Math.round((end - Date.now()) / 1000));
      setLeft(remaining);
      if (remaining === 0) {
        clearInterval(t);
        timeUp.current = true;
        setTimedOut(true);
        setShowTimeUp(true);
        setAsk(null); // these would cover the time-up message
        setZoom(null);
      }
    }, 500);
    return () => clearInterval(t);
  }, [seconds]);

  // One numbered item per screen: a question, or all questions of one passage. `cur` is the item on screen.
  const items = toItems(questions);
  // A section ends where the section name changes; sets without section names fall back to blocks of 12.
  const hasSections = questions.some((q) => q.section);
  const sectionEnd = (i) =>
    hasSections ? items[i][0].section !== (items[i + 1]?.[0].section ?? null) : (i + 1) % SECTION_SIZE === 0;
  // First item of the current section: numbers restart at 1 there and the strip shows this section only.
  let start = cur;
  while (start > 0 && !sectionEnd(start - 1)) start--;
  let end = cur;
  while (end < items.length - 1 && !sectionEnd(end)) end++;
  // The first item still missing an answer; nothing after it can be opened. A question without options can't be answered, so it doesn't block.
  const open = items.findIndex((item) => item.some((q) => !answered[q.id] && OPTIONS.some((o) => q[`option_${o.toLowerCase()}`])));
  const reach = open === -1 ? items.length : open;

  // A new question starts at its top, with its number in the middle of the strip.
  useEffect(() => {
    mainRef.current.scrollTop = 0;
    const nav = navRef.current;
    const num = nav.children[cur - start];
    nav.scrollTo({ top: num.offsetTop - (nav.clientHeight - num.offsetHeight) / 2, behavior: "smooth" });
  }, [cur, start]);

  const count = Object.keys(answered).length;
  const s = Math.max(0, left);
  const hh = String(Math.floor(s / 3600)).padStart(2, "0");
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  const last = cur === items.length - 1;

  function onSubmit(e) {
    // Ref guard: blocks double click / Enter before state re-render disables buttons.
    if (submitLock.current) return e.preventDefault();
    if (!timeUp.current && !confirmed.current && count < questions.length) {
      e.preventDefault();
      return setAsk("finish");
    }
    submitLock.current = true;
    setSubmitting(true);
  }

  return (
    <form ref={formRef} action={action} onSubmit={onSubmit} className="exam" autoComplete="off">
      <input type="hidden" name="test_id" value={testId} />
      <input type="hidden" name="timed_out" value={timedOut ? "1" : "0"} />

      <div className="exam-head">
        <div className="exam-top">
          <button type="button" className="exam-exit" aria-label="Exit test" title="Exit test" onClick={() => setAsk("leave")}><BuyIcon name="back" size={24} /></button>
          <div className="exam-where">
            <div><b>Question:</b> {cur - start + 1}</div>
            {items[cur][0].section && <div className="exam-section"><b>Section:</b> {items[cur][0].section}</div>}
          </div>
          {seconds > 0 && <div className={`exam-clock ${s <= 60 ? "low" : ""}`}>
            <span className="exam-clock-icon" aria-hidden="true">◷</span>
            <div>
              <div>Time Remaining</div>
              <div className="exam-clock-time">{hh}:{mm}:{ss}</div>
            </div>
          </div>}
          <button className="exam-finish-btn" disabled={submitting}>Finish Test</button>
        </div>
        <div className="exam-bar">
          <span className="exam-title"><b>Test:</b> {title}</span>
          <span className="exam-cand"><b>Candidate:</b> {candidate}</span>
        </div>
      </div>

      <div className="exam-body">
        <nav className="exam-nav" ref={navRef} aria-label="Questions">
          {items.slice(start, end + 1).map((item, n) => {
            const i = start + n;
            const done = item.every((q) => answered[q.id]);
            return <button
              type="button"
              key={item[0].id}
              className={`exam-num ${i === cur ? "current" : ""} ${done ? "done" : ""}`}
              aria-label={`Question ${n + 1}${done ? ", answered" : ""}`}
              aria-current={i === cur ? "step" : undefined}
              disabled={i > cur && i > reach}
              onClick={() => setCur(i)}
            >
              {n + 1}
            </button>;
          })}
        </nav>

        <div className="exam-main" ref={mainRef}>
          {items.map((item, i) => {
            const passage = item[0].passage;
            const number = i - start + 1;
            return (
              <div key={item[0].id} hidden={i !== cur}>
                {passage?.instruction && <div className="exam-instruction">{passage.instruction}</div>}
                {passage?.body && <div className="passage">{passage.body}</div>}
                {passage?.image && <ExamImage src={passage.image} alt={`Illustration for question ${number}`} onZoom={setZoom} />}
                {item.map((q, n) => {
                  const label = item.length > 1 ? `${number} (${subLetter(n)})` : number;
                  return (
                    <div key={q.id} className={passage ? "exam-sub" : undefined} role={item.length > 1 ? "group" : undefined} aria-label={item.length > 1 ? `Question ${label}` : undefined}>
                      {(q.text || item.length > 1) && <div className="exam-instruction">{item.length > 1 && `（${subLetter(n)}）`}{q.text}</div>}
                      {q.has_image ? <ExamImage src={q.image_url || `/img/q/${q.id}`} alt={`Illustration for question ${label}`} onZoom={setZoom} /> : null}
                      {q.video_id && (
                        <div className="video">
                          <iframe
                            src={`https://www.youtube-nocookie.com/embed/${q.video_id}`}
                            title={`Listening audio for question ${label}`}
                            allow="encrypted-media; picture-in-picture"
                            allowFullScreen
                            loading="lazy"
                          />
                        </div>
                      )}
                      <div className="exam-options">
                        {OPTIONS.filter((o) => q[`option_${o.toLowerCase()}`]).map((o) => (
                          <label className="exam-option" key={o}>
                            <input
                              type="radio"
                              name={`q_${q.id}`}
                              value={o}
                              onChange={() => setAnswered((a) => ({ ...a, [q.id]: o }))}
                            />
                            {q[`option_${o.toLowerCase()}`]}
                          </label>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      <div className="exam-actions">
        <span>{count}/{questions.length} answered{reach <= cur && (items[cur].length > 1 ? " · Answer every question to continue" : " · Choose an answer to continue")}</span>
        <div>
          <button type="button" className="exam-prev" disabled={cur === 0} onClick={() => setCur((c) => c - 1)}>← Previous</button>
          {last
            ? <button className="exam-end" disabled={submitting || reach <= cur}>{submitting ? "Submitting…" : "Submit test"}</button>
            : <button type="button" className={sectionEnd(cur) ? "exam-end" : undefined} disabled={reach <= cur} onClick={() => setCur((c) => c + 1)}>{sectionEnd(cur) ? "Finish section" : "Next →"}</button>}
        </div>
      </div>

      {ask === "finish" && (
        <ExamDialog title="Finish test" yes="Submit" onNo={() => setAsk(null)} onYes={() => { setAsk(null); confirmed.current = true; formRef.current.requestSubmit(); }}>
          You have {questions.length - count} unanswered question(s). Submit anyway?
        </ExamDialog>
      )}
      {ask === "leave" && (
        <ExamDialog title="Leave test?" yes="Leave" onNo={() => setAsk(null)} onYes={() => router.replace(backHref)}>
          Your answers will be lost.
        </ExamDialog>
      )}

      {zoom && <ZoomDialog {...zoom} onClose={() => setZoom(null)} />}

      {showTimeUp && (
        <div className="modal-backdrop" role="alertdialog" aria-modal="true" aria-labelledby="timeup-title">
          <div className="modal">
            <div className="modal-icon">⏱</div>
            <h2 id="timeup-title">Time limit exceeded</h2>
            <p className="muted">
              You needed to complete the test within the time limit. Your attempt will be
              submitted as <strong>incomplete</strong>, and unanswered questions will be marked as not answered.
            </p>
            <button
              type="button"
              className="primary lg"
              disabled={submitting}
              onClick={() => formRef.current?.requestSubmit()}
            >
              {submitting ? "Submitting…" : "View result"}
            </button>
          </div>
        </div>
      )}
    </form>
  );
}

// Question image; a tap opens it enlarged.
function ExamImage({ src, alt, onZoom }) {
  return (
    <button type="button" className="exam-img-btn" aria-label={`${alt}, enlarge`} title="Tap to enlarge" onClick={() => onZoom({ src, alt })}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="exam-img" src={src} alt="" />
    </button>
  );
}

// The whole image over the full screen; a tap on it zooms in (drag to move around) and out again.
function ZoomDialog({ src, alt, onClose }) {
  const ref = useRef(null);
  const box = useRef(null);
  const [big, setBig] = useState(false);
  useEffect(() => { ref.current.showModal(); }, []);
  useEffect(() => {
    const el = box.current;
    el.scrollTo((el.scrollWidth - el.clientWidth) / 2, (el.scrollHeight - el.clientHeight) / 2);
  }, [big]);
  return (
    <dialog ref={ref} className="exam-zoom" aria-label={alt} onClose={onClose}>
      <button type="button" className="exam-zoom-close" aria-label="Close" title="Close" onClick={onClose}>✕</button>
      <div ref={box}>
        <button type="button" className={`exam-zoom-img ${big ? "big" : ""}`} aria-label={big ? "Zoom out" : "Zoom in"} onClick={() => setBig((v) => !v)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={alt} />
        </button>
      </div>
    </dialog>
  );
}

// Native modal dialog: keeps the keyboard focus inside and closes on Esc.
function ExamDialog({ title, yes, onYes, onNo, children }) {
  const ref = useRef(null);
  useEffect(() => { ref.current.showModal(); }, []);
  return (
    <dialog ref={ref} className="exam-dialog" aria-label={title} onClose={onNo}>
      <h2>{title}</h2>
      <p>{children}</p>
      <div>
        <button type="button" className="exam-prev" onClick={onNo}>Cancel</button>
        <button type="button" onClick={onYes}>{yes}</button>
      </div>
    </dialog>
  );
}
