import Link from "next/link";
import { notFound } from "next/navigation";
import { query, queryOne } from "@/lib/db";
import { addQuestion, deleteQuestion } from "@/app/actions";
import SetFormLink from "@/components/SetFormLink";
import SetTabs from "@/components/SetTabs";
import AddQuestionsImport from "@/components/AddQuestionsImport";
import { formatDuration } from "@/lib/duration";
import QuestionFields from "@/components/QuestionFields";
import { getSections } from "@/lib/sectionList";
import EditQuestionButton from "@/components/EditQuestionButton";
import SubmitButton from "@/components/SubmitButton";
import { requireRole } from "@/lib/session";

// Everything about one set and its questions. Used by the full page and by the pop-up over the admin list.
export default async function SetDetail({ id, popup = false }) {
  await requireRole("admin");
  const test = await queryOne("SELECT * FROM tests WHERE id = ?", [Number(id)]);
  const sections = await getSections();
  if (!test) notFound();
  const questions = await query("SELECT * FROM questions WHERE test_id = ? ORDER BY id", [test.id]);

  return (
    <>
      {!popup && <Link href="/admin" className="back">← All tests</Link>}
      {/* A set with questions shows only its questions; the ways to add content are for an empty set. */}
      {questions.length === 0 && (
        <>
          <div className="page-head">
            <div>
              <h1>{test.title}</h1>
              <p className="muted">{test.duration_seconds > 0 ? `${formatDuration(test.duration_seconds)} · ` : ""}0 questions · Total points: 0</p>
            </div>
            <span className={`badge ${test.is_published ? "ok" : ""}`}>{test.is_published ? "Published" : "Draft"}</span>
          </div>

          <div className="card">
            <SetTabs
              ariaLabel="Add questions another way"
              panels={[
                {
                  id: "link",
                  label: "Add Google Form link",
                  node: <SetFormLink testId={test.id} url={test.form_url} />,
                },
                {
                  id: "manual",
                  label: "Add question manually",
                  node: (
                    <form action={addQuestion} className="stack">
                      <input type="hidden" name="test_id" value={test.id} />
                      <QuestionFields sections={sections} />
                      <div><SubmitButton className="primary" pendingText="Adding…">Add question</SubmitButton></div>
                    </form>
                  ),
                },
                { id: "script", label: "Generate from script", node: <AddQuestionsImport testId={test.id} kind="script" /> },
                { id: "import", label: "Import from Google Form", node: <AddQuestionsImport testId={test.id} kind="form" /> },
              ]}
            />
          </div>
        </>
      )}

      {questions.length > 0 && <h2 style={{ margin: "24px 0 12px" }}>Questions</h2>}
      {questions.map((q, i) => (
        <div className="card" key={q.id} id={`q-${q.id}`}>
          <div className="q-head">
            <span className="q-num">{i + 1}</span>
            <div className="q-text">{q.text}</div>
            <span className="badge">{q.marks} mark{q.marks > 1 ? "s" : ""}</span>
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
            <form action={deleteQuestion}>
              <input type="hidden" name="id" value={q.id} />
              <input type="hidden" name="test_id" value={test.id} />
              <button className="sm danger">Delete</button>
            </form>
          </div>
        </div>
      ))}
    </>
  );
}
