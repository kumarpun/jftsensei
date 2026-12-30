"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import BuyIcon from "@/components/BuyIcon";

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
        setAsk(null); // it would cover the time-up message
      }
    }, 500);
    return () => clearInterval(t);
  }, [seconds]);

  // A section ends where the section name changes; sets without section names fall back to blocks of 12.
  const hasSections = questions.some((q) => q.section);
  const sectionEnd = (i) =>
    hasSections ? questions[i].section !== (questions[i + 1]?.section ?? null) : (i + 1) % SECTION_SIZE === 0;
  // First question of the current section: numbers restart at 1 there and the strip shows this section only.
  let start = cur;
  while (start > 0 && !sectionEnd(start - 1)) start--;
  let end = cur;
  while (end < questions.length - 1 && !sectionEnd(end)) end++;
  // The first question still without an answer; nothing after it can be opened. One without options can't be answered, so it doesn't block.
  const open = questions.findIndex((q) => !answered[q.id] && OPTIONS.some((o) => q[`option_${o.toLowerCase()}`]));
  const reach = open === -1 ? questions.length : open;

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
  const last = cur === questions.length - 1;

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
            {questions[cur].section && <div className="exam-section"><b>Section:</b> {questions[cur].section}</div>}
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
          {questions.slice(start, end + 1).map((q, n) => {
            const i = start + n;
            return <button
              type="button"
              key={q.id}
              className={`exam-num ${i === cur ? "current" : ""} ${answered[q.id] ? "done" : ""}`}
              aria-label={`Question ${n + 1}${answered[q.id] ? ", answered" : ""}`}
              aria-current={i === cur ? "step" : undefined}
              disabled={i > cur && i > reach}
              onClick={() => setCur(i)}
            >
              {n + 1}
            </button>;
          })}
        </nav>

        <div className="exam-main" ref={mainRef}>
          {questions.map((q, i) => (
            <div key={q.id} hidden={i !== cur}>
              {q.text && <div className="exam-instruction">{q.text}</div>}
              {q.has_image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="exam-img" src={q.image_url || `/img/q/${q.id}`} alt={`Illustration for question ${i - start + 1}`} />
              ) : null}
              {q.video_id && (
                <div className="video">
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${q.video_id}`}
                    title={`Listening audio for question ${i - start + 1}`}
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
          ))}
        </div>
      </div>

      <div className="exam-actions">
        <span>{count}/{questions.length} answered{reach <= cur && " · Choose an answer to continue"}</span>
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
