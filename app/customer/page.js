import { formatDuration } from "@/lib/duration";
import { query } from "@/lib/db";
import { ensurePassMark, isPassed, PASS_RULES_SQL } from "@/lib/passmark";
import { GATED_SQL } from "@/lib/access";
import { mergeLinkedFree } from "@/lib/linked";
import AnnouncementCard from "@/components/AnnouncementCard";
import { requireRole } from "@/lib/session";
import { buyEnabled } from "@/lib/settings";
import FeaturedCarousel from "@/components/FeaturedCarousel";
import CxEmpty from "@/components/CxEmpty";
import MdIcon from "@/components/MdIcon";
import CxSearch from "@/components/CxSearch";
import SetsPage, { count, EntryTile, PdfsPage } from "@/components/SetsPage";
import OpeningCard from "@/components/OpeningCard";
import { upcomingOpenings } from "@/lib/openings";
import { withFrom } from "@/lib/back";
import { categoryRank, setOrder } from "@/lib/categories";
import { visiblePdfs, freeCategoryPdfs, PDF_KINDS, pdfKinds } from "@/lib/pdfs";

export default async function CustomerTests({ searchParams }) {
  const user = await requireRole("customer");
  const { cat, pdfs: pdfView } = await searchParams; // ?cat=<id>|general opens a sets page, ?pdfs=<kind> a PDF page
  // Sets sold through an active package (whole category or individually) live under My Packages / Buy Packages; All Tests shows only free ones.
  const order = await setOrder();
  await ensurePassMark();
  const allTests = await mergeLinkedFree((await query(
    `SELECT t.*, (SELECT COUNT(*) FROM questions q WHERE q.test_id = t.id) AS question_count,
            (SELECT MAX(a.score / a.total) FROM attempts a WHERE a.test_id = t.id AND a.user_id = ? AND a.total > 0) AS best,
            (SELECT a.score FROM attempts a WHERE a.test_id = t.id AND a.user_id = ? AND a.total > 0 ORDER BY a.score / a.total DESC, a.id DESC LIMIT 1) AS best_score,
            (SELECT a.total FROM attempts a WHERE a.test_id = t.id AND a.user_id = ? AND a.total > 0 ORDER BY a.score / a.total DESC, a.id DESC LIMIT 1) AS best_total,
            ${PASS_RULES_SQL}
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
  // A set opens its test; one with only a Google Form opens the form (a set with both offers both).
  const row = (t) => {
    const form = t.form_url && !(t.question_count > 0);
    const from = `/customer?cat=${t.category ? t.category_id : "general"}`;
    const formHref = t.form_url ? withFrom(`/customer/form/${t.id}`, from) : null;
    return {
      id: t.id,
      title: t.title,
      folder: t.folder,
      form,
      meta: meta(t),
      badge: t.best !== null && <span className={`cx-pill ${isPassed(t.best_score, t.best_total, t) ? "ok" : "bad"}`}>Best {pct(t.best)}%</span>,
      href: form ? formHref : t.question_count > 0 ? withFrom(`/customer/test/${t.id}`, from) : null,
      formHref: form ? null : formHref,
      end: form || t.question_count > 0 ? "chevron" : "soon",
    };
  };
  const none = allTests.filter((t) => !t.category);
  // One entry per card; each opens its own page.
  const cards = [
    ...categories.map((c) => ({ key: String(c.id), name: c.name, sets: allTests.filter((t) => t.category_id === c.id), docs: catPdfs.filter((p) => p.category_id === c.id) })),
    ...(none.length > 0 ? [{ key: "general", name: "General", sets: none, docs: [] }] : []),
  ];
  const kinds = Object.entries(PDF_KINDS)
    .map(([kind, label]) => ({ kind, label: kind === "learning" ? "Learning Material" : label, docs: pdfs.filter((p) => pdfKinds(p.kind).includes(kind)) }))
    .filter((k) => k.docs.length > 0);

  const card = cards.find((c) => c.key === cat);
  if (card) {
    const here = `/customer?cat=${card.key}`;
    return pdfView && card.docs.length > 0
      ? <PdfsPage docs={card.docs} here={`${here}&pdfs=1`} backHref={here} />
      : <SetsPage title={card.name} rows={card.sets.map(row)} pdfCount={card.docs.length} pdfHref={`${here}&pdfs=1`} backHref="/customer" />;
  }
  const pdfKind = kinds.find((k) => k.kind === pdfView);
  if (pdfKind) return <PdfsPage title={pdfKind.label} docs={pdfKind.docs} here={`/customer?pdfs=${pdfKind.kind}`} backHref="/customer" />;

  return (
    <>
      <div className="page-head cx-tab-head">
        <div>
          <h1>Hi, <span className="cx-hi">{user.name.split(" ")[0]}</span> 👋</h1>
          <p className="muted">Pick a set and start practising.</p>
        </div>
      </div>
      <div className="cx-top cx-list">
        {openings.map((o) => <OpeningCard key={o.id} label={o.label} date={o.date} at={o.at} />)}
      </div>
      <div className="cx-sheet cx-list">
        {featured.length > 0 && (
          <div className="cx-mob"><FeaturedCarousel items={featured.map((a) => ({ id: a.id, title: a.title, body: a.body, src: a.has_image ? a.image_url || `/img/a/${a.id}` : null }))} /></div>
        )}
        {featured.map((a) => <div key={a.id} className="cx-desk"><AnnouncementCard a={a} /></div>)}
        <CxSearch options={cards.map((c) => c.name)}>
          {kinds.map((k) => (
            <EntryTile key={k.kind} href={`/customer?pdfs=${k.kind}`} icon={k.kind === "interview" ? "mic" : "book"} title={k.label} sub={count(k.docs.length, "PDF")} subIcon="doc" data-search-hide />
          ))}
          {cards.map((c) => (
            <EntryTile key={c.key} href={`/customer?cat=${c.key}`} icon="folder" title={c.name} data-cat={c.name}
              sub={c.sets.length > 0 ? count(c.sets.length, "set") : count(c.docs.length, "PDF")} subIcon={c.sets.length > 0 ? "layers" : "doc"} />
          ))}
        </CxSearch>
        {allTests.length === 0 && pdfs.length === 0 && catPdfs.length === 0 && <>
          <div className="card empty cx-desk">No free sets available yet. Check back soon.</div>
          <div className="cx-mob"><CxEmpty icon={<MdIcon name="folder" size={34} />} title="No free sets right now" text={`Check ${(await buyEnabled()) ? "Buy Packages" : "Packages"} for more sets.`} /></div>
        </>}
      </div>
    </>
  );
}
