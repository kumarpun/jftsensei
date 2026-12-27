import Link from "next/link";
import { query } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { fmtDate } from "@/lib/dates";
import { formatDuration } from "@/lib/duration";
import Countdown from "@/components/Countdown";
import { categoryRank, setOrder } from "@/lib/categories";
import { subNameMap } from "@/lib/linked";
import { packagePdfs, pdfSlot } from "@/lib/pdfs";

export default async function MyPackages() {
  const user = await requireRole("customer");
  const rank = await categoryRank();
  const label = await subNameMap();
  const [purchases, tests, pdfs] = await Promise.all([
    query(
    `SELECT pu.*, p.name, p.days, (pu.status = 'active' AND pu.expires_at > NOW()) AS live,
            DATEDIFF(pu.expires_at, NOW()) AS days_left, TIMESTAMPDIFF(SECOND, NOW(), pu.expires_at) AS secs_left
     FROM purchases pu JOIN packages p ON p.id = pu.package_id
     WHERE pu.user_id = ? AND (pu.status = 'pending' OR (pu.status = 'active' AND pu.expires_at > NOW())) ORDER BY pu.id DESC`,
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

  const slot = await pdfSlot();

  const isForm = (t) => t.form_url && Number(t.qc) === 0;
  const meta = (t) => [!isForm(t) && `${t.qc} questions`, t.duration_seconds > 0 && formatDuration(t.duration_seconds)].filter(Boolean).join(" · ");

  // One numbered set row (numbering restarts per folder), linking to the test or its Google Form.
  const row = (t, i) => {
    const inner = (
      <>
        <span className="cx-row-main">
          <span className="cx-row-title"><span className="cx-row-num">{String(i + 1).padStart(2, "0")}</span>{t.title}</span>
          {meta(t) && <span className="cx-row-meta">{meta(t)}</span>}
        </span>
        <Icon name={isForm(t) ? "open" : "play"} className="cx-row-ico" />
      </>
    );
    return isForm(t)
      ? <a className="cx-row" key={t.id} href={t.form_url} target="_blank" rel="noopener noreferrer">{inner}</a>
      : <Link className="cx-row" key={t.id} href={`/customer/test/${t.id}`}>{inner}</Link>;
  };

  // Sets without a folder first, then one collapsible group per folder (first-appearance order), as in the app.
  // The PDFs folder sits where the admin dragged it among the folders, or last.
  const grouped = (list, docs) => {
    const groups = new Map();
    for (const t of list) {
      const k = t.folder || "";
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(t);
    }
    const keys = [...groups.keys()].sort((a, b) => (a ? 1 : 0) - (b ? 1 : 0));
    const at = keys.indexOf(slot(list, docs));
    const out = keys.map((k) => k
      ? (
        <details className="cx-folder" key={`f-${k}`}>
          <summary><Icon name="folder" /><b>{k}</b><small>({groups.get(k).length})</small><span className="cx-folder-chev">⌄</span></summary>
          <div className="cx-rows">{groups.get(k).map(row)}</div>
        </details>
      )
      : groups.get(k).map(row));
    if (docs.length > 0) out.splice(at < 0 ? out.length : at, 0, pdfGroup(docs));
    return out;
  };

  // The PDFs of the package's categories, collapsed like a folder.
  const pdfGroup = (docs) => (
    <details className="cx-folder" key="pdfs">
      <summary><Icon name="doc" /><b>PDFs</b><small>({docs.length})</small><span className="cx-folder-chev">⌄</span></summary>
      <div className="cx-rows">
        {docs.map((d, i) => (
          <a className="cx-row" key={d.id} href={`/pdf/${d.id}`} target="_blank" rel="noopener noreferrer">
            <span className="cx-row-main"><span className="cx-row-title"><span className="cx-row-num">{String(i + 1).padStart(2, "0")}</span>{d.title}</span></span>
            <Icon name="open" className="cx-row-ico" />
          </a>
        ))}
      </div>
    </details>
  );

  return (
    <>
      <div className="page-head">
        <div>
          <h1>My Packages</h1>
          <p className="muted">Packages you have requested or unlocked.</p>
        </div>
      </div>
      <div className="cx-list">
        {purchases.map((p) => {
          const list = tests.filter((t) => t.package_id === p.package_id);
          const cats = [...new Set(list.map((t) => label(t.category_id, t.category)).filter(Boolean))];
          const heading = cats.length ? cats.join(" · ") : p.name;
          const n = list.length;
          const docs = pdfs.filter((d) => d.package_id === p.package_id);
          return (
            <details className="cx-set" key={p.id}>
              <summary>
                <div className="cx-set-top">
                  <span className="cx-pills">
                    <span className="cx-pill grad">{n} {n === 1 ? "set" : "sets"}</span>
                    <span className="cx-pill days"><Icon name="timer" />{p.days} {p.days === 1 ? "day" : "days"}</span>
                  </span>
                  {p.live
                    ? <span className="cx-pill ok"><Icon name="timer" /><Countdown seconds={Math.max(0, Number(p.secs_left))} /></span>
                    : <span className="cx-pill warn">Pending approval</span>}
                </div>
                <span className="cx-accent" />
                <h3 className="cx-set-title">{heading}</h3>
                {cats.length > 0 && <span className="cx-set-sub">{p.name}</span>}
                {p.live && <span className="cx-set-sub">Until {fmtDate(p.expires_at)}</span>}
                {p.live && n + docs.length > 0 && <span className="cx-more">{n > 0 ? "View sets" : "View PDFs"} <span className="cx-chev">⌄</span></span>}
              </summary>
              {p.live && n + docs.length > 0 && <div className="cx-rows">{grouped(list, docs)}</div>}
              {p.status === "pending" && <p className="cx-set-note">The admin will activate it once payment is confirmed.</p>}
            </details>
          );
        })}
      </div>
      {purchases.length === 0 && (
        <div className="card empty cx-empty">
          <span className="cx-empty-ico"><Icon name="library" /></span>
          <b>No packages yet</b>
          <span className="muted">Packages you buy show up here.</span>
          <Link className="btn primary" href="/customer/packages">Browse packages</Link>
        </div>
      )}
    </>
  );
}

// Material-style outline icons used by the mobile app (play_circle_outline, open_in_new, timer_outlined, folder, local_library).
const ICONS = {
  play: <><circle cx="12" cy="12" r="9" /><path d="M10 8.5v7l5.5-3.5z" /></>,
  open: <><path d="M14 4h6v6M20 4l-9 9" /><path d="M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5" /></>,
  timer: <><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2.5M9 2h6" /></>,
  folder: <path d="M3 6.5A1.5 1.5 0 014.5 5H9l2 2h8.5A1.5 1.5 0 0121 8.5v9a1.5 1.5 0 01-1.5 1.5h-15A1.5 1.5 0 013 17.5z" />,
  doc: <><path d="M14 3H7a1.5 1.5 0 00-1.5 1.5v15A1.5 1.5 0 007 21h10a1.5 1.5 0 001.5-1.5V7.5z" /><path d="M14 3v4.5h4.5M9 13h6M9 16.5h6" /></>,
  library: <><path d="M12 21c-2.5-2-5.5-3-9-3V8c3.5 0 6.5 1 9 3 2.5-2 5.5-3 9-3v10c-3.5 0-6.5 1-9 3z" /><circle cx="12" cy="5" r="2.5" /></>,
};
function Icon({ name, className = "" }) {
  return (
    <svg className={`cx-ico ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}
