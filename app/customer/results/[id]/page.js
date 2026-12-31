import { Fragment } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { query, queryOne } from "@/lib/db";
import { ensurePassMark, isPassed, levelOf, passMarkLabel, PASS_RULES_SQL } from "@/lib/passmark";
import { ensurePassages, withPassages } from "@/lib/passages";
import { groupBySection, subLetter, toItems } from "@/lib/sections";
import { requireRole } from "@/lib/session";
import YouTubeVideo from "@/components/YouTubeVideo";

const COLORS = ["var(--primary)", "#4f7fd8", "var(--primary-hover)", "#7fa8f0", "#2f4f9e"];

export default async function ResultDetail({ params }) {
  const { id } = await params;
  const user = await requireRole("customer");
  await ensurePassMark();
  await ensurePassages();
  const attempt = await queryOne(
    `SELECT a.*, t.title, t.section_order, ${PASS_RULES_SQL} FROM attempts a JOIN tests t ON t.id = a.test_id
     WHERE a.id = ? AND a.user_id = ?`,
    [Number(id), user.id]
  );
  if (!attempt) notFound();
  const answers = await withPassages(groupBySection(await query(
    `SELECT aa.selected, aa.is_correct, q.text, q.option_a, q.option_b, q.option_c, q.option_d, q.correct_option, q.id AS qid, q.marks, q.section, q.has_image, q.image_url, q.video_id, q.feedback, q.feedback_correct, q.passage_id
     FROM attempt_answers aa JOIN questions q ON q.id = aa.question_id
     WHERE aa.attempt_id = ? ORDER BY q.id`,
    [attempt.id]
  ), attempt.section_order));
  const pct = attempt.total ? Math.round((attempt.score / attempt.total) * 100) : 0;
  const correct = answers.filter((a) => a.is_correct).length;
  const skipped = answers.filter((a) => !a.selected).length;
  const passed = isPassed(attempt.score, attempt.total, attempt);
  const passMark = passMarkLabel(attempt.total, attempt);
  const level = levelOf(attempt.score, attempt.total, attempt);
  const bySection = new Map();
  for (const a of answers) {
    const name = a.section || "General";
    const t = bySection.get(name) || { name, got: 0, total: 0 };
    t.total += a.marks;
    if (a.is_correct) t.got += a.marks;
    bySection.set(name, t);
  }
  // Show the breakdown as soon as any question has a section; unsectioned ones fall under "General".
  const sections = answers.some((a) => a.section)
    ? [...bySection.values()].map((t) => ({ ...t, pct: t.total ? (t.got / t.total) * 100 : 0 }))
    : [];
  const items = toItems(answers);
  // Numbers start at 1 in each section, as in the test itself. Without sections they count straight through.
  const sectionStart = (item) => items.findIndex((x) => (x[0].section || "") === (item[0].section || ""));

  return (
    <>
      <Link href="/customer/results" className="back">← My results</Link>
      <div className="card result-card">
        <h2 className="result-label">Result</h2>
        <h1 className="result-title">Your Exam Results</h1>
        <div className="result-score">
          <div className="result-num">{attempt.score} / {attempt.total}</div>
          <div className={`result-status ${passed ? "pass" : "fail"}`}>{passed ? "🎉 PASSED" : "NOT PASSED"}</div>
          {level && <div className="result-level">Level {level}</div>}
          {attempt.timed_out ? <span className="badge bad" style={{ marginTop: 8 }}>Incomplete · time limit exceeded</span> : null}
        </div>
        <div className="row" style={{ gap: 8, justifyContent: "center", margin: "12px 0" }}>
          <span className="badge">{pct}%</span>
          {passMark && <span className="badge">Pass mark {passMark}</span>}
          <span className="badge ok">{correct} correct</span>
          <span className="badge bad">{answers.length - correct - skipped} wrong</span>
          <span className="badge">{skipped} not answered</span>
        </div>
        <h3 className="result-label">{attempt.title}</h3>
        <p className="muted" style={{ margin: "0 0 14px" }}>Submitted {new Date(attempt.submitted_at).toLocaleString()}</p>
        {sections.length > 0 && (
          <>
            <h3 className="result-label">Section Breakdown</h3>
            {sections.map((sec, i) => (
              <div className="sec" key={sec.name}>
                <div className="sec-row"><span>{sec.name}</span><span className="muted">{sec.pct.toFixed(1)}%</span></div>
                <div className="sec-track"><div className="sec-fill" style={{ width: `${sec.pct}%`, background: COLORS[i % COLORS.length] }} /></div>
              </div>
            ))}
          </>
        )}
      </div>

      <h2 style={{ margin: "24px 0 12px" }}>Review</h2>
      {items.map((item, i) => {
        const passage = item[0].passage;
        const start = sectionStart(item);
        const number = i - start + 1;
        return (
          <Fragment key={item[0].qid}>
          {sections.length > 0 && i === start && <h3 className="q-section">{item[0].section || "General"}</h3>}
          <div className="card">
            {passage && (
              <>
                <div className="q-head">
                  <span className="q-num">{number}</span>
                  <div className="q-text">{passage.instruction}</div>
                </div>
                {passage.body && <div className="passage">{passage.body}</div>}
                {passage.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="exam-img" src={passage.image} alt={`Illustration for question ${number}`} />
                )}
                {passage.videoId && <YouTubeVideo id={passage.videoId} title={`Shared video for question ${number}`} />}
              </>
            )}
            {item.map((a, n) => (
              <div className={passage ? "q-sub" : undefined} key={a.qid}>
                <Answer a={a} number={passage ? (item.length > 1 ? `(${subLetter(n)})` : null) : number} label={item.length > 1 ? `${number} (${subLetter(n)})` : number} />
              </div>
            ))}
          </div>
          </Fragment>
        );
      })}
    </>
  );
}

function Answer({ a, number, label }) {
  const feedback = a.is_correct ? a.feedback_correct : a.feedback;
  return (
    <>
      <div className="q-head">
        {number && <span className="q-num">{number}</span>}
        <div className="q-text">{a.text}</div>
        <span className={`badge ${a.is_correct ? "ok" : a.selected ? "bad" : ""}`}>
          {a.is_correct ? "Correct" : a.selected ? "Wrong" : "Not answered"}
        </span>
      </div>
      {a.has_image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="exam-img" src={a.image_url || `/img/q/${a.qid}`} alt={`Illustration for question ${label}`} />
      ) : null}
      <div className="options">
        {["A", "B", "C", "D"].filter((o) => a[`option_${o.toLowerCase()}`]).map((o) => {
          const cls = o === a.correct_option ? "correct" : o === a.selected ? "wrong" : "";
          return (
            <div key={o} className={`option ${cls}`}>
              {a[`option_${o.toLowerCase()}`]}
              <span className="tag">
                {o === a.correct_option ? (o === a.selected ? "Your answer ✓" : "Correct answer") : o === a.selected ? "Your answer" : ""}
              </span>
            </div>
          );
        })}
      </div>
      {feedback && <div className="q-feedback"><strong>Feedback:</strong> {feedback}</div>}
    </>
  );
}
