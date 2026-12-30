import Link from "next/link";
import { notFound } from "next/navigation";
import { query, queryOne } from "@/lib/db";
import { deleteQuestion } from "@/app/actions";
import AddQuestionPanel from "@/components/AddQuestionPanel";
import { formatDuration } from "@/lib/duration";
import { getSections } from "@/lib/sectionList";
import { groupBySection } from "@/lib/sections";
import DuplicateQuestionButton from "@/components/DuplicateQuestionButton";
import EditQuestionButton from "@/components/EditQuestionButton";
import SectionFilter from "@/components/SectionFilter";
import { requireRole } from "@/lib/session";

// Everything about one set and its questions. Used by the full page and by the pop-up over the admin list.
export default async function SetDetail({ id, popup = false }) {
  await requireRole("admin");
  const test = await queryOne("SELECT * FROM tests WHERE id = ?", [Number(id)]);
  const sections = await getSections();
  if (!test) notFound();
  const questions = groupBySection(await query("SELECT * FROM questions WHERE test_id = ? ORDER BY id", [test.id]));
  // With sections, each one gets a heading and its numbers start at 1, as in the test itself.
  const hasSections = questions.some((q) => q.section);
  const jumps = questions.filter((q, i) => i === 0 || (q.section || "") !== (questions[i - 1].section || "")).map((q) => ({ id: q.id, section: q.section || "", name: q.section || "No section" }));
  const inSection = (q) => questions.filter((x) => (x.section || "") === (q.section || ""));

  return (
    <>
      {!popup && <Link href="/admin" className="back">← All tests</Link>}
      {questions.length === 0 && (
        <div className="page-head">
          <div>
            <h1>{test.title}</h1>
            <p className="muted">{test.duration_seconds > 0 ? `${formatDuration(test.duration_seconds)} · ` : ""}0 questions · Total points: 0</p>
          </div>
          <span className={`badge ${test.is_published ? "ok" : ""}`}>{test.is_published ? "Published" : "Draft"}</span>
        </div>
      )}

      <AddQuestionPanel testId={test.id} formUrl={test.form_url} sections={sections} count={questions.length} jumps={jumps}>
      {questions.map((q, index) => {
        const group = hasSections ? inSection(q) : questions;
        const i = hasSections ? group.indexOf(q) : index;
        return (
        <SectionFilter key={q.id} section={q.section || ""}>
        {hasSections && i === 0 && (
          <h3 className="q-section" id={`section-${q.id}`}>
            {q.section || "No section"}
            <span className="badge">{group.length} question{group.length > 1 ? "s" : ""}</span>
          </h3>
        )}
        <div className="card" id={`q-${q.id}`}>
          <div className="q-head">
            <span className="q-num">{i + 1}</span>
            <div className="q-text">{q.text}</div>
            <div className="q-tags">
              {q.section && <span className="badge">{q.section}</span>}
              <span className="badge">{q.marks} mark{q.marks > 1 ? "s" : ""}</span>
            </div>
          </div>
          {(q.has_image || q.video_id) && (
            <div className="admin-media">
            {q.has_image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="exam-img admin-q-img" src={q.image_url || `/img/q/${q.id}`} alt={`Illustration for question ${i + 1}`} loading="lazy" />
            ) : null}
            {q.video_id && (
              <div className="video">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${q.video_id}`}
                  title={`Video for question ${i + 1}`}
                  allow="encrypted-media; picture-in-picture"
                  allowFullScreen
                  loading="lazy"
                />
              </div>
            )}
            </div>
          )}
          <ul className="q-admin-opts">
            {["A", "B", "C", "D"].filter((o) => q[`option_${o.toLowerCase()}`]).map((o) => (
              <li key={o} className={q.correct_option === o ? "good" : ""}>
                {o}. {q[`option_${o.toLowerCase()}`]}{q.correct_option === o && " ✓"}
              </li>
            ))}
          </ul>
          <div className="row" style={{ gap: 8 }}>
            <EditQuestionButton sections={sections} q={q} testId={test.id} number={i + 1} />
            <DuplicateQuestionButton q={q} />
            <form action={deleteQuestion}>
              <input type="hidden" name="id" value={q.id} />
              <input type="hidden" name="test_id" value={test.id} />
              <button className="sm danger">Delete</button>
            </form>
          </div>
        </div>
        </SectionFilter>
        );
      })}
      </AddQuestionPanel>
    </>
  );
}
