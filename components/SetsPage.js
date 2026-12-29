import Link from "next/link";
import BuyIcon from "@/components/BuyIcon";

export const count = (n, one) => `${n} ${n === 1 ? one : `${one}s`}`;

// Opens in the app (Link) or, for Google Forms and PDFs, in a new tab.
function Go({ href, external, ...rest }) {
  return external ? <a href={href} target="_blank" rel="noopener noreferrer" {...rest} /> : <Link href={href} {...rest} />;
}

// Outlined tile with a round icon, title, small line and chevron (the mobile app's EntryTile).
// Without an href it is locked: it shows a lock and cannot be opened.
export function EntryTile({ href, external, icon, title, sub, subIcon, ...rest }) {
  const inner = (
    <>
      <span className="sp-circle"><BuyIcon name={icon} size={26} /></span>
      <span className="sp-tile-text">
        <b>{title}</b>
        <small><BuyIcon name={subIcon} size={14} />{sub}</small>
      </span>
      {href ? <BuyIcon name="chevron" size={24} /> : <span className="sp-lock"><BuyIcon name="lock" size={20} /></span>}
    </>
  );
  return href
    ? <Go className="sp-tile" href={href} external={external} {...rest}>{inner}</Go>
    : <div className="sp-tile" {...rest}>{inner}</div>;
}

// Blue header with a back arrow over a rounded sheet, shared by the sets and PDF pages.
function TopPage({ title, note, side, backHref, children }) {
  return (
    <section className="sp">
      <header className="sp-head">
        <Link className="sp-back" href={backHref} aria-label="Back"><BuyIcon name="back" size={24} /></Link>
        <div>
          <h1>{title}</h1>
          {note && <p>{note}</p>}
        </div>
        {side && <span className="sp-count"><BuyIcon name="layers" size={18} />{side}</span>}
      </header>
      <div className="sp-body">{children}</div>
    </section>
  );
}

// PDFs on their own page. `locked` lists them without a link (packages not bought yet).
export function PdfsPage({ title = "Learning Material", docs, backHref, locked = false }) {
  return (
    <TopPage title={title} backHref={backHref}>
      <div className="sp-tiles">
        {docs.map((d) => <EntryTile key={d.id} href={locked ? undefined : `/pdf/${d.id}`} external icon="doc" title={d.title} sub="PDF" subIcon="doc" />)}
      </div>
    </TopPage>
  );
}

// Full page listing the sets of one category or package, as in the mobile app (sets_page.dart).
// rows: { id, title, folder, form, meta, strong, badge, href, external, formHref, end }
//   form: Google Form set (listed after the exams)   href: missing = not tappable
//   formHref: extra Google Form of a set that also has questions   end: "open" | "chevron" | "lock" | "free" | "soon"
// Never pass a form link for a set the customer has not unlocked: it would be readable in the page source.
export default function SetsPage({ title, note, description, rows, pdfCount = 0, pdfHref, backHref }) {
  return (
    <TopPage title={title} note={note} side={rows.length > 0 && count(rows.length, "set")} backHref={backHref}>
      {description && <p className="sp-desc">{description}</p>}
      {pdfCount > 0 && <EntryTile href={pdfHref} icon="book" title="Learning Material" sub={count(pdfCount, "PDF")} subIcon="doc" />}
      {[rows.filter((r) => !r.form), rows.filter((r) => r.form)].map((list, i) => <Folders key={i} rows={list} />)}
    </TopPage>
  );
}

// Sets without a folder first, then one collapsible group per folder in the order they first appear.
function Folders({ rows }) {
  const folders = new Map([["", []]]);
  for (const r of rows) folders.set(r.folder || "", [...(folders.get(r.folder || "") || []), r]);
  return [...folders].map(([name, list]) => name
    ? (
      <details className="sp-folder" key={name} open>
        <summary><b>{name}</b><small>{count(list.length, "set")}</small><BuyIcon name="down" size={26} /></summary>
        {list.map((r) => <Row key={r.id} r={r} />)}
      </details>
    )
    : list.map((r) => <Row key={r.id} r={r} />));
}

function Row({ r }) {
  const inner = (
    <>
      {r.form ? <span className="sp-circle sp-circle-sm"><BuyIcon name="clipboard" size={21} /></span> : <ExamIcon />}
      <span className="sp-row-text">
        <b>{r.title}</b>
        {r.meta && <small className={r.strong ? "strong" : undefined}>{r.meta}</small>}
      </span>
      {r.badge}
      {r.end === "free" && <span className="sp-free">FREE</span>}
      {r.end === "soon"
        ? <span className="cx-pill">Coming soon</span>
        : <span className={r.end === "lock" ? "sp-lock" : "sp-go"}><BuyIcon name={r.end === "free" ? "chevron" : r.end} size={r.end === "lock" ? 20 : 24} /></span>}
    </>
  );
  return (
    <div className="sp-row">
      {r.href ? <Go className="sp-row-main" href={r.href} external={r.external}>{inner}</Go> : <div className="sp-row-main">{inner}</div>}
      {r.formHref && <a className="btn sm" href={r.formHref} target="_blank" rel="noopener noreferrer">Google Form ↗</a>}
    </div>
  );
}

// Exam paper with a clock and pencil, the app's icon for a set (widgets/exam_icon.dart).
function ExamIcon() {
  return (
    <span className="sp-exam">
      <svg viewBox="27 35 512 512" fill="none" stroke="#0f2a5c" strokeWidth="21" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M48 186V117A30 30 0 0 1 78 87H155M303 87H380A30 30 0 0 1 410 117V312M410 430V509A30 30 0 0 1 380 539H336M289 539H78A30 30 0 0 1 48 509V233" />
        <circle cx="229" cy="121" r="78" />
        <path d="M229 82V121H260M128 254H330" />
        {[332, 432].map((y) => <g key={y}><rect x="128" y={y - 28} width="55" height="56" rx="12" /><path d={`M232 ${y - 23}H330M232 ${y + 23}H330`} /></g>)}
        <path d="M374 384L459 220A31 31 0 0 1 514 249L427 412L390 438Q372 446 372 428ZM374 384L427 412M444 252L497 281" />
      </svg>
    </span>
  );
}
