import PagedList from "@/components/PagedList";
import CatPopup from "@/components/CatPopup";
import Link from "next/link";
import { query } from "@/lib/db";
import { getSections } from "@/lib/sectionList";
import CategoryChecks from "@/components/CategoryChecks";
import CategoryField from "@/components/CategoryField";
import CategoryPrice from "@/components/CategoryPrice";
import { toggleSetPaid, togglePdfVisible, deletePdf } from "@/app/actions";
import { allCategoryPdfs, blobEnabled, ensurePdfs, fmtSize, PDF_FOLDER } from "@/lib/pdfs";
import PdfUploadModal from "@/components/PdfUploadModal";
import PdfEditModal from "@/components/PdfEditModal";
import PdfRows from "@/components/PdfRows";
import ConfirmButton from "@/components/ConfirmButton";
import SetRowMenu from "@/components/SetRowMenu";
import NoPriceHint from "@/components/NoPriceHint";
import FolderMenu from "@/components/FolderMenu";
import SetDnd from "@/components/SetDnd";
import SortableFolders from "@/components/SortableFolders";
import ManualSetWizard from "@/components/ManualSetWizard";
import SubmitButton from "@/components/SubmitButton";
import DurationFields from "@/components/DurationFields";
import { formatDuration } from "@/lib/duration";
import { ensurePassMark } from "@/lib/passmark";
import { durationLabel } from "@/lib/linked";

export default async function AdminTests({ searchParams }) {
  const { cat } = await searchParams;
  // Independent queries run together: each one is a round trip to the database.
  const [tests, sections, pdfs, folderRows, catRows, pkgRows] = await Promise.all([
    query(`
    SELECT t.*, (SELECT COUNT(*) FROM questions q WHERE q.test_id = t.id) AS question_count,
           (SELECT COUNT(*) FROM attempts a WHERE a.test_id = t.id) AS attempt_count
    FROM tests t ORDER BY t.position = 0, t.position, t.id ASC`),
    getSections(),
    allCategoryPdfs(),
    query("SELECT category_id, name, position FROM folders"),
    Promise.all([ensurePassMark(), ensurePdfs()]).then(() => // they add the pass_* and pdf_position columns
      query("SELECT id, name, price, original_price, days, duration_seconds, pass_mark, pass_unit, pass_levels, position, sub_name, link_id, link_rank, pdf_position FROM categories")),
    query(
    `SELECT pc.category_id AS target, 'category' AS kind, p.* FROM package_categories pc JOIN packages p ON p.id = pc.package_id
     UNION ALL
     SELECT CAST(pt.test_id AS CHAR), 'test', p.* FROM package_tests pt JOIN packages p ON p.id = pt.package_id`
    ),
  ]);
  // Categories are identified by id (names may repeat). Sets without a category go in a trailing group with id null.
  const groups = catRows
    .map((c) => ({ id: c.id, name: c.name, cat: c, sets: tests.filter((t) => t.category_id === c.id) }))
    .sort((a, b) => (Number(a.cat.position) || 1e9) - (Number(b.cat.position) || 1e9) || a.name.localeCompare(b.name) || a.id - b.id);
  const loose = tests.filter((t) => !t.category_id);
  if (loose.length) groups.push({ id: null, name: "", cat: undefined, sets: loose });
  // Linked copies (made by "Copy category", e.g. 1/2/3 week packages) are shown together in one grouped box, one slim row each.
  const linkSize = new Map();
  for (const c of catRows) if (c.link_id) linkSize.set(c.link_id, (linkSize.get(c.link_id) || 0) + 1);
  const grouped = (c) => !!c?.link_id && linkSize.get(c.link_id) > 1;
  const paid = new Map(pkgRows.toReversed().map((r) => [`${r.kind}:${r.target}`, r])); // reversed: the first row wins
  const paidOf = (kind, target) => paid.get(`${kind}:${target}`);
  const catById = new Map(catRows.map((c) => [c.id, c]));
  const catChoices = catRows.map((c) => ({ id: c.id, name: c.name })); // one list for every row, so it is sent to the browser once

  // Choices for "Move to category": linked copies share a name, so the sub-category name and length tell them apart.
  const moveTargets = groups.filter((g) => g.id).map((g) => ({ id: g.id, name: [g.name, g.cat.sub_name && `(${g.cat.sub_name})`, durationLabel(g.cat.days) && `· ${durationLabel(g.cat.days)}`].filter(Boolean).join(" ") }));

  const setRow = (t, i) => (
    <div className="cat-set" key={t.id} draggable data-set-id={t.id}>
      <div className="grow">
        <span className="set-grip" aria-hidden="true" title="Drag to reorder or move to a folder">⠿</span>{" "}
        <span className="muted">{String(i + 1).padStart(2, "0")}</span>{" "}
        {t.form_url && t.question_count === 0
          ? <a href={t.form_url} target="_blank" rel="noopener noreferrer"><strong>{t.title}</strong></a>
          : <Link href={`/admin/tests/${t.id}`} scroll={false}><strong>{t.title}</strong></Link>}
        <div className="muted">{t.form_url && t.question_count === 0 ? `Google Form${t.duration_seconds > 0 ? ` · ${formatDuration(t.duration_seconds)}` : ""}` : `${t.duration_seconds > 0 ? `${formatDuration(t.duration_seconds)} · ` : ""}${t.question_count} questions · ${t.attempt_count} attempts`}</div>
      </div>
      {paidOf("test", t.id) ? (
        <form action={toggleSetPaid}><input type="hidden" name="id" value={t.id} /><button className="sm" title="Click to make this set free"><span className="badge ok">Paid · {Number(paidOf("test", t.id).price)}</span></button></form>
      ) : catById.get(t.category_id)?.price != null ? (
        <form action={toggleSetPaid}><input type="hidden" name="id" value={t.id} /><button className="sm" title="Make this set paid at the category price">Free · make paid</button></form>
      ) : <NoPriceHint />}
      <span className={`badge ${t.is_published ? "ok" : ""}`}>{t.is_published ? "Published" : "Draft"}</span>
      <SetRowMenu id={t.id} published={!!t.is_published} title={t.title} categories={catChoices} test={{ id: t.id, title: t.title, description: t.description, form_url: t.form_url, duration_seconds: t.duration_seconds, category_id: t.category_id }} />
    </div>
  );

  // A category's PDFs, collapsed like a folder. Rows have no data-set-id, so they stay out of the set drag-and-drop; PdfRows orders them.
  const pdfList = (list, back) => (
    <details className="folder-card">
      <summary>
        {back && <span className="folder-back" title="Back to all folders">‹ All folders</span>}
        <span className="folder-ico" aria-hidden="true">📄</span>
        <strong className="grow">PDFs</strong>
        <span className="muted">{list.length} {list.length === 1 ? "PDF" : "PDFs"}</span>
        <span className="cat-chev" aria-hidden="true">⌄</span>
      </summary>
      <PdfRows key={list.map((p) => p.id).join("|")} as="div" className="cat-sets" ids={list.map((p) => p.id)}>
        {list.map((p) => (
          <div className="cat-set" key={p.id}>
            {list.length > 1 && <span className="pdf-grip" aria-hidden="true" title="Drag to reorder">⠿</span>}
            <div className="grow">
              <a href={`/pdf/${p.id}`} target="_blank" rel="noopener noreferrer"><strong>{p.title}</strong></a>
              <span className="muted">{fmtSize(p.size)}</span>
            </div>
            <form action={togglePdfVisible}>
              <input type="hidden" name="id" value={p.id} />
              <button className="sm" title={p.visible ? "Click to hide from customers" : "Click to show to customers"}><span className={`badge${p.visible ? " ok" : ""}`}>{p.visible ? "Shown" : "Hidden"}</span></button>
            </form>
            <PdfEditModal pdf={{ id: p.id, title: p.title }} />
            <form action={deletePdf}>
              <input type="hidden" name="id" value={p.id} />
              <ConfirmButton className="sm danger" message={`Delete "${p.title}"?`}>Delete</ConfirmButton>
            </form>
          </div>
        ))}
      </PdfRows>
    </details>
  );

  const folderPos = (g) => new Map(folderRows.filter((f) => f.category_id === g.id).map((f) => [f.name, Number(f.position) || 1e9]));
  // A category's folders in their saved order (folders with no saved position last, by name).
  const folderNames = (g) => {
    const pos = folderPos(g);
    return [...new Set([...pos.keys(), ...g.sets.map((t) => t.folder).filter(Boolean)])]
      .sort((x, y) => (pos.get(x) ?? 1e9) - (pos.get(y) ?? 1e9) || x.localeCompare(y));
  };

  // The same with the PDFs folder at its saved place (on top until it is dragged).
  const withPdfs = (g) => {
    const names = folderNames(g);
    const pos = folderPos(g);
    const at = names.findIndex((n) => (pos.get(n) ?? 1e9) >= (Number(g.cat.pdf_position) || 0));
    return names.toSpliced(at < 0 ? names.length : at, 0, PDF_FOLDER);
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Sets</h1>
          <p className="muted">Manage categories, sets and questions.</p>
        </div>
      </div>

      <div className="card-head" style={{ padding: "0 4px 8px" }}>
        <h3>Categories &amp; sets</h3>
        <div className="row" style={{ gap: 12, alignItems: "center" }}>
          <span className="muted">{groups.filter((g) => g.id).length} categories · {tests.length} sets</span>
          <ManualSetWizard kind="category" />
        </div>
      </div>
      <CatPopup />
      <div className="stack" style={{ gap: 14 }}>
        {(() => {
          const cards = groups.map((g) => {
          return (
            <div className="cat-wrap" key={g.id ?? "none"} data-cat-id={g.id ?? ""}>
            {g.id && <div className="cat-price-corner"><CategoryPrice category={g.id} name={g.name} cat={g.cat} paidCount={g.sets.filter((t) => paidOf("test", t.id)).length} total={g.sets.length} publishedCount={g.sets.filter((t) => t.is_published).length} /></div>}
            <button type="button" className="cat-close" aria-label="Close" title="Close (Esc)">✕</button>
            <details className="cat-card" open={String(cat) === String(g.id)}>
              <summary>
                <div className="pkg-badges">
                  <span className="pkg-badge solid">{g.sets.length} {g.sets.length === 1 ? "set" : "sets"}</span>
                  {/* At least one set is taken in the app (has its own questions), not only as a Google Form. */}
                  {g.sets.some((t) => t.question_count > 0) && <span className="pkg-badge gold">Exam</span>}
                  {g.id && <span className={`pkg-badge cat-price-inline${g.cat?.price != null ? " priced" : ""}`}>{g.cat?.price != null ? `Price ${Number(g.cat.price)} · ${g.cat.days}d · ${g.sets.filter((t) => paidOf("test", t.id)).length}/${g.sets.length} paid` : "No price set"}</span>}
                </div>
                {grouped(g.cat) && <div className="cat-title cat-title-short">{durationLabel(g.cat.days) || g.cat.sub_name || g.name}</div>}
                <div className={`cat-title${grouped(g.cat) ? " cat-title-full" : ""}`}>{g.name || "No category"}{g.cat?.sub_name && <> (<strong>{g.cat.sub_name}</strong>)</>}</div>
                <span className="cat-more">Manage sets <span className="cat-chev" aria-hidden="true">⌄</span></span>
              </summary>
              <SetDnd><div className="cat-sets">
                {g.id && (
                  <div className="row" style={{ gap: 8 }}>
                    <ManualSetWizard kind="folder" category={g.id} categoryName={g.name} />
                    <ManualSetWizard kind="set" category={g.id} categoryName={g.name} folders={folderNames(g)} />
                    <PdfUploadModal className="btn sm" category={{ id: g.id, name: g.name }} useBlob={blobEnabled()}>+ Add PDF</PdfUploadModal>
                  </div>
                )}
                {g.id && (() => {
                  const docs = pdfs.filter((p) => p.category_id === g.id);
                  const names = docs.length > 0 ? withPdfs(g) : folderNames(g);
                  return (
                    <SortableFolders key={names.join("|")} category={g.id} names={names} labels={names.map((n) => n.trim())}>
                      {names.map((fname) => {
                        if (fname === PDF_FOLDER) return <div className="folder-wrap" key={fname}>{pdfList(docs, names.length > 1)}</div>;
                        const fsets = g.sets.filter((t) => t.folder === fname);
                        const fpub = fsets.filter((t) => t.is_published).length;
                        return (
                          <div className="folder-wrap" key={fname}>
                            <details className="folder-card" data-drop-folder={fname}>
                              <summary>
                                {names.length > 1 && <span className="folder-back" title="Back to all folders">‹ All folders</span>}
                                <span className="folder-ico" aria-hidden="true">📁</span>
                                <strong>{fname}</strong>
                                <span className="list-search-slot grow" />
                                {fsets.length > 0 && fpub === 0 && <span className="badge">Draft</span>}
                                {fpub > 0 && fpub < fsets.length && <span className="badge">{fsets.length - fpub} draft</span>}
                                <span className="muted">{fsets.length} {fsets.length === 1 ? "set" : "sets"}</span>
                                <span className="cat-chev" aria-hidden="true">⌄</span>
                              </summary>
                              <PagedList name={`${g.id}/${fname}`} className="cat-sets set-scroll" search={fsets.map((t, i) => `${i + 1} ${t.title}`)}>{fsets.map(setRow)}</PagedList>
                            </details>
                            <div className="folder-menu">
                              <FolderMenu key={fsets.map((t) => t.id).join(",")} category={g.id} categoryName={g.name} folder={fname} count={fsets.length} published={fpub} paid={fsets.filter((t) => paidOf("test", t.id)).length} categories={moveTargets} sets={g.sets.map((t) => ({ id: t.id, title: t.title, folder: t.folder || "" }))} sections={sections} />
                            </div>
                          </div>
                        );
                      })}
                    </SortableFolders>
                  );
                })()}
                <div data-drop-folder="" className="set-zone"><PagedList name={String(g.id)} className="cat-sets set-scroll">{g.sets.filter((t) => !t.folder).map(setRow)}</PagedList></div>
              </div></SetDnd>
            </details>
            </div>
          );
          });
          const named = groups.map((g, i) => [g, cards[i]]).filter(([g]) => g.id);
          // A linked group takes one sortable slot named by its members' ids joined with "," (saveCategoryOrder expands it).
          const slots = [];
          const byLink = new Map();
          for (const [g, c] of named) {
            const link = grouped(g.cat) ? g.cat.link_id : null;
            if (link && byLink.has(link)) byLink.get(link).push([g, c]);
            else { const m = [[g, c]]; if (link) byLink.set(link, m); slots.push(m); }
          }
          const items = slots.map((m) => {
            if (m.length === 1) return { name: String(m[0][0].id), label: m[0][0].name, node: m[0][1] };
            m.sort(([a], [b]) => (Number(a.cat.days) || 1e9) - (Number(b.cat.days) || 1e9) || (Number(a.cat.price) || 0) - (Number(b.cat.price) || 0) || a.id - b.id);
            const lead = [...m].sort(([a], [b]) => (Number(a.cat.link_rank) || 0) - (Number(b.cat.link_rank) || 0))[0][0];
            return {
              name: m.map(([g]) => g.id).join(","),
              label: lead.name,
              node: (
                <details className="cat-group" key="group" open={m.some(([g]) => String(cat) === String(g.id))}>
                  <summary className="cat-group-head"><strong>{lead.name}</strong><span className="muted">{m.length} packages · {m[0][0].sets.length} sets each</span><span className="cat-chev" aria-hidden="true">⌄</span></summary>
                  {m.map(([, c]) => c)}
                </details>
              ),
            };
          });
          return (
            <>
              <SortableFolders key={items.map((x) => x.name).join("|")} kind="category" names={items.map((x) => x.name)} labels={items.map((x) => x.label)}>{items.map((x) => x.node)}</SortableFolders>
              {groups.map((g, i) => (g.id ? null : cards[i]))}
            </>
          );
        })()}
        {groups.length === 0 && <div className="card empty">No sets yet — add a category to get started.</div>}
      </div>
    </>
  );
}
