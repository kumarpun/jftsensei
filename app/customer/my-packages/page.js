import Link from "next/link";
import { query } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { buyEnabled } from "@/lib/settings";
import { fmtDate } from "@/lib/dates";
import { formatDuration } from "@/lib/duration";
import BuyIcon from "@/components/BuyIcon";
import CxEmpty from "@/components/CxEmpty";
import Countdown from "@/components/Countdown";
import { withFrom } from "@/lib/back";
import SetsPage, { count, PdfsPage } from "@/components/SetsPage";
import { categoryRank, setOrder } from "@/lib/categories";
import { subNameMap } from "@/lib/linked";
import { packagePdfs } from "@/lib/pdfs";

export default async function MyPackages({ searchParams }) {
  const { open, pdfs: pdfView } = await searchParams; // ?open=<purchase id> opens that package's sets page
  const user = await requireRole("customer");
  const rank = await categoryRank();
  const label = await subNameMap();
  const [purchases, tests, pdfs] = await Promise.all([
    query(
    `SELECT pu.*, p.name, p.days, TIMESTAMPDIFF(SECOND, NOW(), pu.expires_at) AS secs_left
     FROM purchases pu JOIN packages p ON p.id = pu.package_id
     WHERE pu.user_id = ? AND pu.status = 'active' AND pu.expires_at > NOW() ORDER BY pu.id DESC`,
    [user.id]),
    query(
    `SELECT pc.package_id, t.id, t.title, t.category, t.category_id, t.folder, t.position, t.form_url, t.duration_seconds, (SELECT COUNT(*) FROM questions q WHERE q.test_id = t.id) AS qc FROM package_categories pc
     JOIN tests t ON t.category_id = pc.category_id AND t.is_published = 1
     UNION
     SELECT pt.package_id, t.id, t.title, t.category, t.category_id, t.folder, t.position, t.form_url, t.duration_seconds, (SELECT COUNT(*) FROM questions q WHERE q.test_id = t.id) AS qc FROM package_tests pt
     JOIN tests t ON t.id = pt.test_id AND t.is_published = 1 ORDER BY id`
  ),
    packagePdfs(),
  ]);

  // Follow the admin's category order: sets by their category, purchases by their earliest category (newest first within a tie).
  const pkgRank = (id) => Math.min(1e9, ...tests.filter((t) => t.package_id === id).map((t) => rank(t.category_id)));
  purchases.sort((a, b) => pkgRank(a.package_id) - pkgRank(b.package_id) || b.id - a.id);
  tests.sort(await setOrder()); // admin set order (folders, then position)
  tests.sort((a, b) => rank(a.category_id) - rank(b.category_id));

  const isForm = (t) => t.form_url && Number(t.qc) === 0;
  const meta = (t) => [!isForm(t) && `${t.qc} questions`, t.duration_seconds > 0 && formatDuration(t.duration_seconds)].filter(Boolean).join(" · ");

  const row = (from) => (t) => ({
    id: t.id,
    title: t.title,
    folder: t.folder,
    form: isForm(t),
    meta: meta(t),
    href: withFrom(`/customer/${isForm(t) ? "form" : "test"}/${t.id}`, from),
    end: "chevron",
  });

  // Only approved packages with something to open, as in the app. Pending requests stay under Buy Packages.
  const cards = purchases.map((p) => {
    const list = tests.filter((t) => t.package_id === p.package_id);
    const cats = [...new Set(list.map((t) => label(t.category_id, t.category)).filter(Boolean))];
    // The package name is added only when several categories make up the heading, as in the app.
    return { p, list, docs: pdfs.filter((d) => d.package_id === p.package_id), heading: cats.length ? cats.join(" · ") : p.name, note: cats.length > 1 ? p.name : "" };
  }).filter((c) => c.list.length + c.docs.length > 0);

  // Only the customer's own, active purchases open; any other id shows the list.
  const shown = cards.find((c) => String(c.p.id) === open);
  if (shown) {
    const here = `/customer/my-packages?open=${shown.p.id}`;
    return pdfView && shown.docs.length > 0
      ? <PdfsPage docs={shown.docs} here={`${here}&pdfs=1`} backHref={here} />
      : <SetsPage title={shown.heading} note={shown.note} rows={shown.list.map(row(here))} pdfCount={shown.docs.length} pdfHref={`${here}&pdfs=1`} backHref="/customer/my-packages" />;
  }

  return (
    <>
      <div className="page-head cx-tab-head">
        <div>
          <h1>My Packages</h1>
          <p className="muted">Packages you have unlocked.</p>
        </div>
      </div>
      <div className="cx-list">
        {cards.map((c) => <OwnedCard key={c.p.id} {...c} />)}
      </div>
      {cards.length === 0 && (
        <CxEmpty icon={<BuyIcon name="library" size={34} />} title="No packages yet" text={(await buyEnabled()) ? "Packages you buy show up here once approved." : "Your unlocked packages show up here. Open Packages to request sets."}>
          <Link className="btn primary" href="/customer/packages">Browse packages</Link>
        </CxEmpty>
      )}
    </>
  );
}

// Blue card of one active purchase; opens its sets page.
function OwnedCard({ p, list, docs, heading, note }) {
  const onlyPdfs = list.length === 0;
  return (
    <Link className="sp-own" href={`/customer/my-packages?open=${p.id}`}>
      <h2>{heading}</h2>
      {note && <p className="sp-own-note">{note}</p>}
      <p className="bp-facts">
        <span><BuyIcon name="layers" size={17} />{onlyPdfs ? count(docs.length, "PDF") : count(list.length, "set")}</span>
        <span><BuyIcon name="timer" size={17} />{count(p.days, "day")}</span>
        <span><BuyIcon name="clock" size={17} />Until {fmtDate(p.expires_at)}</span>
      </p>
      <div className="sp-own-bar">
        <span><BuyIcon name="hourglass" size={18} /><Countdown seconds={Math.max(0, Number(p.secs_left))} /></span>
        <b>{onlyPdfs ? "Open PDFs" : "Open sets"}<BuyIcon name="chevron" size={18} /></b>
      </div>
    </Link>
  );
}
