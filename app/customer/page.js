import { formatDuration } from "@/lib/duration";
import Link from "next/link";
import { query } from "@/lib/db";
import { ensurePassMark, isPassed, PASS_RULES_SQL } from "@/lib/passmark";
import { GATED_SQL } from "@/lib/access";
import { mergeLinkedFree } from "@/lib/linked";
import AnnouncementCard from "@/components/AnnouncementCard";
import { requireRole } from "@/lib/session";
import CxSearch from "@/components/CxSearch";
import OpeningCard from "@/components/OpeningCard";
import { upcomingOpenings } from "@/lib/openings";
import { categoryRank, setOrder } from "@/lib/categories";
import { visiblePdfs, freeCategoryPdfs, PDF_KINDS, pdfKinds } from "@/lib/pdfs";

export default async function CustomerTests({ searchParams }) {
  const user = await requireRole("customer");
  const { cat } = await searchParams;
  // Sets sold through an active package (whole category or individually) live under My Packages / Buy Packages; All Tests shows only free ones.
  const order = await setOrder();
  await ensurePassMark();
  const allTests = await mergeLinkedFree((await query(
    `SELECT t.*, (SELECT COUNT(*) FROM questions q WHERE q.test_id = t.id) AS question_count,
            (SELECT MAX(a.score / a.total) FROM attempts a WHERE a.test_id = t.id AND a.user_id = ? AND a.total > 0) AS best,
            (SELECT a.score FROM attempts a WHERE a.test_id = t.id AND a.user_id = ? AND a.total > 0 ORDER BY a.score / a.total DESC, a.id DESC LIMIT 1) AS best_score,
            (SELECT a.total FROM attempts a WHERE a.test_id = t.id AND a.user_id = ? AND a.total > 0 ORDER BY a.score / a.total DESC, a.id DESC LIMIT 1) AS best_total,
            ${PASS_RULES_SQL},
            0 AS locked
     FROM tests t WHERE t.is_published = 1
       AND NOT ${GATED_SQL}
       ORDER BY t.id`,
    [user.id, user.id, user.id]
  )).sort(order));
  const openings = await upcomingOpenings();
  const pdfs = await visiblePdfs();
  const catPdfs = await mergeLinkedFree(await freeCategoryPdfs());
  const featured = await query("SELECT id, title, body, has_image, image_url, featured, created_at, 1 AS secs_left FROM announcements WHERE featured = 1 AND visible = 1 ORDER BY id DESC");
  const rank = await categoryRank();
  const categories = [...new Map([...allTests, ...catPdfs].filter((t) => t.category_id).map((t) => [t.category_id, { id: t.category_id, name: t.category }])).values()].sort((a, b) => rank(a.id) - rank(b.id) || a.name.localeCompare(b.name) || a.id - b.id);
  const pct = (b) => Math.round(b * 100);
  const meta = (t) => {
    const dur = t.duration_seconds > 0 ? ` · ${formatDuration(t.duration_seconds)}` : "";
    return t.question_count > 0 ? `${t.question_count} questions${dur}` : t.form_url ? `Google Form${dur}` : "";
  };
  // One set row inside a category card (the app's SetCard row): number + title, meta line, best score and actions.
  const row = (t, i) => (
    <div className="cx-row" key={t.id}>
      <div className="cx-row-main">
        <div className="cx-row-title"><span className="cx-row-num">{String(i + 1).padStart(2, "0")}</span>{t.title}</div>
        <div className="cx-row-meta">{meta(t)}{t.folder && <> · 📁 {t.folder}</>}</div>
      </div>
      <div className="cx-row-end">
        {t.best !== null && <span className={`cx-pill ${isPassed(t.best_score, t.best_total, t) ? "ok" : "bad"}`}>Best {pct(t.best)}%</span>}
        {t.form_url && (
          <a className={`btn sm ${t.question_count > 0 ? "" : "primary"}`} href={t.form_url} target="_blank" rel="noopener noreferrer">Open Google Form ↗</a>
        )}
        {t.question_count > 0 && t.locked
          ? <Link className="btn sm" href="/customer/packages">🔒 Get a package</Link>
          : t.question_count > 0
          ? <Link className="btn sm primary" href={`/customer/test/${t.id}`}>{t.best !== null ? "Retake" : "Start"}</Link>
          : !t.form_url && <span className="cx-pill">Coming soon</span>}
      </div>
    </div>
  );
  const pdfRow = (p, i) => (
    <a className="cx-row" key={`pdf-${p.id}`} href={`/pdf/${p.id}`} target="_blank" rel="noopener noreferrer">
      <div className="cx-row-main">
        <div className="cx-row-title"><span className="cx-row-num">{String(i + 1).padStart(2, "0")}</span>{p.title}</div>
      </div>
      <div className="cx-row-end"><span className="cx-pill primary">Open ↗</span></div>
    </a>
  );
  const none = allTests.filter((t) => !t.category);
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Hi, <span className="cx-hi">{user.name.split(" ")[0]}</span> 👋</h1>
          <p className="muted">Pick a set and start practising.</p>
        </div>
      </div>
      <div className="cx-list">
        {openings.map((o) => <OpeningCard key={o.id} label={o.label} date={o.date} at={o.at} />)}
        {featured.map((a) => <AnnouncementCard key={a.id} a={a} />)}
        <CxSearch options={[...categories.map((c) => c.name), ...(none.length > 0 ? ["General"] : [])]}>
        {Object.entries(PDF_KINDS).map(([kind, label]) => {
          const list = pdfs.filter((p) => pdfKinds(p.kind).includes(kind));
          if (list.length === 0) return null;
          return (
            <details className="cx-tile" key={kind} data-search-hide>
              <summary>
                <span className="cx-tile-ico" aria-hidden="true">{kind === "interview" ? "🎤" : "📖"}</span>
                <span className="cx-tile-text">
                  <b>{kind === "learning" ? "Learning Material" : label}</b>
                  <small>📄 {list.length} {list.length === 1 ? "PDF" : "PDFs"}</small>
                </span>
                <span className="cx-chev" aria-hidden="true">⌄</span>
              </summary>
              <div className="cx-rows">
                {list.map(pdfRow)}
              </div>
            </details>
          );
        })}
        {categories.map((c) => {
          const list = allTests.filter((t) => t.category_id === c.id);
          const docs = catPdfs.filter((p) => p.category_id === c.id);
          return (
            <details className="cx-set" key={c.id} data-cat={c.name} open={String(cat) === String(c.id) || categories.length === 1}>
              <summary>
                <div className="cx-set-top">
                  {list.length > 0 && <span className="cx-pill grad">{list.length} {list.length === 1 ? "set" : "sets"}</span>}
                  {docs.length > 0 && <span className="cx-pill primary">📄 {docs.length} {docs.length === 1 ? "PDF" : "PDFs"}</span>}
                  <span className="cx-pill ok">Free</span>
                </div>
                <span className="cx-accent" aria-hidden="true" />
                <h3 className="cx-set-title">{c.name}</h3>
                <span className="cx-more">{list.length > 0 ? "View sets" : "View PDFs"} <span className="cx-chev" aria-hidden="true">⌄</span></span>
              </summary>
              <div className="cx-rows">{list.map(row)}{docs.map(pdfRow)}</div>
            </details>
          );
        })}
        {none.length > 0 && (
          <div className="cx-set cx-set-plain" data-cat="General">
            <div className="cx-rows">{none.map(row)}</div>
          </div>
        )}
        </CxSearch>
        {allTests.length === 0 && pdfs.length === 0 && catPdfs.length === 0 && <div className="card empty">No free sets available yet. Check back soon.</div>}
      </div>
    </>
  );
}
