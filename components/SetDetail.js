import Link from "next/link";
import { notFound } from "next/navigation";
import { query, queryOne } from "@/lib/db";
import { deleteQuestion } from "@/app/actions";
import AddQuestionPanel from "@/components/AddQuestionPanel";
import AddToPassageButton from "@/components/AddToPassageButton";
import { formatDuration } from "@/lib/duration";
import { getSections } from "@/lib/sectionList";
import { ensurePassages, withPassages } from "@/lib/passages";
import { groupBySection, subLetter, toItems } from "@/lib/sections";
import DeletePassageButton from "@/components/DeletePassageButton";
import DuplicateQuestionButton from "@/components/DuplicateQuestionButton";
import EditQuestionButton from "@/components/EditQuestionButton";
import SectionFilter from "@/components/SectionFilter";
import { requireRole } from "@/lib/session";
import YouTubeVideo from "@/components/YouTubeVideo";

// Everything about one set and its questions. Used by the full page and by the pop-up over the admin list.
export default async function SetDetail({ id, popup = false }) {
  await requireRole("admin");
  const test = await queryOne("SELECT * FROM tests WHERE id = ?", [Number(id)]);
  const sections = await getSections();
  if (!test) notFound();
  await ensurePassages();
  const questions = await withPassages(groupBySection(await query("SELECT * FROM questions WHERE test_id = ? ORDER BY id", [test.id])));
  // With sections, each one gets a heading and its numbers start at 1, as in the test itself.
  const hasSections = questions.some((q) => q.section);
  const jumps = questions.filter((q, i) => i === 0 || (q.section || "") !== (questions[i - 1].section || "")).map((q) => ({ id: q.id, section: q.section || "", name: q.section || "No section" }));
  const totalMarks = questions.reduce((n, q) => n + Number(q.marks), 0);
  // One card per number: a question, or all questions of one shared passage.
  const items = toItems(questions).map((item) => ({ item, section: item[0].section || "", passage: item[0].passage }));
  const inSection = (section) => items.filter((x) => !hasSections || x.section === section);
  const passages = items.filter((x) => x.passage).map((x) => ({ id: x.passage.id, number: inSection(x.section).indexOf(x) + 1, count: x.item.length, section: x.section }));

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

      <AddQuestionPanel testId={test.id} formUrl={test.form_url} sections={sections} count={questions.length} totalMarks={totalMarks} jumps={jumps} passages={passages}>
      {items.map((x) => {
        const { item, section, passage } = x;
        const group = inSection(section);
        const number = group.indexOf(x) + 1;
        const total = group.reduce((n, g) => n + g.item.length, 0);
        const q = item[0];
        return (
        <SectionFilter key={q.id} section={section}>
        {hasSections && number === 1 && (
          <h3 className="q-section" id={`section-${q.id}`}>
            {q.section || "No section"}
            <span className="badge">{total !== group.length && `${group.length} number${group.length > 1 ? "s" : ""} · `}{total} question{total > 1 ? "s" : ""}</span>
          </h3>
        )}
        {passage ? (
          <div className="card">
            <div className="q-head">
              <span className="q-num">{number}</span>
              <div className="q-text">{passage.instruction}</div>
              {q.section && <div className="q-tags"><span className="badge">{q.section}</span></div>}
            </div>
            {passage.body && <div className="passage">{passage.body}</div>}
            {(passage.image || passage.videoId) && (
              <div className="admin-media">
                {passage.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="exam-img admin-q-img" src={passage.image} alt={`Illustration for question ${number}`} loading="lazy" />
                )}
                {passage.videoId && <YouTubeVideo id={passage.videoId} title={`Shared video for question ${number}`} />}
              </div>
            )}
            {item.map((s, n) => (
              <div className="q-sub" id={`q-${s.id}`} key={s.id}>
                <Question q={s} testId={test.id} sections={sections} badge={`(${subLetter(n)})`} number={`${number} (${subLetter(n)})`} passageCount={item.length} />
              </div>
            ))}
            <div className="q-sub row between">
              <AddToPassageButton passageId={passage.id} />
              <DeletePassageButton passageId={passage.id} testId={test.id} number={number} count={item.length} />
            </div>
          </div>
        ) : (
          <div className="card" id={`q-${q.id}`}>
            <Question q={q} testId={test.id} sections={sections} badge={number} number={number} showSection />
          </div>
        )}
        </SectionFilter>
        );
      })}
      </AddQuestionPanel>
    </>
  );
}

// One question with its buttons. badge: the number in the circle; number: the full one, for labels.
function Question({ q, testId, sections, badge, number, passageCount, showSection }) {
  return (
    <>
      <div className="q-head">
        <span className="q-num">{badge}</span>
        <div className="q-text">{q.text}</div>
        <div className="q-tags">
          {showSection && q.section && <span className="badge">{q.section}</span>}
          <span className="badge">{q.marks} mark{q.marks > 1 ? "s" : ""}</span>
        </div>
      </div>
      {(q.has_image || q.video_id) && (
        <div className="admin-media">
        {q.has_image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="exam-img admin-q-img" src={q.image_url || `/img/q/${q.id}`} alt={`Illustration for question ${number}`} loading="lazy" />
        ) : null}
        {q.video_id && <YouTubeVideo id={q.video_id} title={`Video for question ${number}`} />}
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
        <EditQuestionButton sections={sections} q={q} testId={testId} number={number} passageCount={passageCount} />
        <DuplicateQuestionButton q={q} />
        <form action={deleteQuestion}>
          <input type="hidden" name="id" value={q.id} />
          <input type="hidden" name="test_id" value={testId} />
          <button className="sm danger">Delete</button>
        </form>
      </div>
    </>
  );
}
