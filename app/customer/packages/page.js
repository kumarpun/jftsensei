import { GATED_SQL } from "@/lib/access";
import { formatDuration } from "@/lib/duration";
import { mergeLinkedFree, subNameMap } from "@/lib/linked";
import { packagePdfs } from "@/lib/pdfs";
import { query } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { buyEnabled } from "@/lib/settings";
import BuyCard from "@/components/BuyCard";
import BuyIcon from "@/components/BuyIcon";
import CxEmpty from "@/components/CxEmpty";
import MdIcon from "@/components/MdIcon";
import CxSearch from "@/components/CxSearch";
import { withFrom } from "@/lib/back";
import SetsPage, { count, PdfsPage } from "@/components/SetsPage";
import { categoryRank, setOrder } from "@/lib/categories";

export default async function BuyPackages({ searchParams }) {
  const { sets: setsView, pdfs: pdfView } = await searchParams; // ?sets=<plan key> opens that plan's sets page
  const label = await subNameMap();
  const rank = await categoryRank();
  const catRows = await query("SELECT id, name, link_id, link_rank FROM categories");
  const catName = new Map(catRows.map((r) => [r.id, r.name]));
  const catLink = new Map(catRows.map((r) => [r.id, r]));
  const user = await requireRole("customer");
  const buy = await buyEnabled(); // off: no prices, and "Request sets" instead of Buy Now
  const [packages, included, titles, mine, pkgCats, pdfs, freeRows] = await Promise.all([
    query("SELECT * FROM packages WHERE is_active = 1 ORDER BY price, id"),
    query(
    `SELECT pc.package_id, pc.category_id, MAX(t.category) AS category, COUNT(t.id) AS sets
     FROM package_categories pc JOIN tests t ON t.category_id = pc.category_id AND t.is_published = 1
     GROUP BY pc.package_id, pc.category_id ORDER BY category, pc.category_id`
  ),
    query(
    `SELECT pc.package_id, t.id, t.title, t.category, t.category_id, t.folder, t.position, t.duration_seconds,
            (SELECT COUNT(*) FROM questions q WHERE q.test_id = t.id) AS question_count
     FROM package_categories pc JOIN tests t ON t.category_id = pc.category_id AND t.is_published = 1 WHERE ${GATED_SQL}
     UNION
     SELECT pt.package_id, t.id, t.title, t.category, t.category_id, t.folder, t.position, t.duration_seconds,
            (SELECT COUNT(*) FROM questions q WHERE q.test_id = t.id) AS question_count
     FROM package_tests pt JOIN tests t ON t.id = pt.test_id AND t.is_published = 1 ORDER BY id`
  ),
    query(
    `SELECT id, package_id, status FROM purchases
     WHERE user_id = ? AND (status = 'pending' OR (status = 'active' AND expires_at > NOW()))`,
    [user.id]),
    query(
    `SELECT pt.package_id, t.category_id, t.category FROM package_tests pt JOIN tests t ON t.id = pt.test_id WHERE t.category_id IS NOT NULL`
  ),
    packagePdfs(),
    query(
    `SELECT t.id, t.origin_id, t.title, t.category, t.category_id, t.folder, t.position, t.duration_seconds,
            (SELECT COUNT(*) FROM questions q WHERE q.test_id = t.id) AS question_count
     FROM tests t WHERE t.is_published = 1 AND NOT ${GATED_SQL} ORDER BY t.id`
  ),
  ]);

  const order = await setOrder();
  const freeSets = (await mergeLinkedFree(freeRows.sort(order))).filter((t) => t.question_count > 0);
  titles.sort(order); // admin drag-and-drop set order

  // Only packages with at least one published paid set are on sale.
  const onSale = packages.filter((p) => titles.some((r) => r.package_id === p.id));

  const info = (p) => {
    const cats = included.filter((r) => r.package_id === p.id);
    const list = titles.filter((r) => r.package_id === p.id);
    const setCats = [...new Set(pkgCats.filter((r) => r.package_id === p.id).map((r) => r.category_id))].filter((c) => !cats.some((x) => x.category_id === c));
    return { cats, list, setCats };
  };
  // Sets sold one by one are grouped under their category, like Free Sets; whole-category / mixed packages stay standalone.
  const groups = new Map();
  const rest = [];
  for (const p of onSale) {
    const { cats, setCats } = info(p);
    if (cats.length === 0 && setCats.length === 1) groups.set(setCats[0], [...(groups.get(setCats[0]) || []), p]);
    else rest.push(p);
  }
  // One category-wide package per grouped category (created when first bought) is what the single card buys.
  const catPkg = new Map();
  const standalone = [];
  for (const p of rest) {
    const { cats, setCats } = info(p);
    if (cats.length === 1 && setCats.length === 0 && groups.has(cats[0].category_id) && !catPkg.has(cats[0].category_id)) catPkg.set(cats[0].category_id, p);
    else standalone.push(p);
  }
  // Category names of a standalone package. They head its card (and label it in the search/filter), as in the app.
  const pkgNames = (p) => {
    const { cats, setCats } = info(p);
    return [...new Set([...cats.map((c) => label(c.category_id, c.category)), ...setCats.map((c) => label(c, catName.get(c)))])];
  };
  const prices = (p) => ({ days: p.days, price: Number(p.price), oldPrice: p.original_price ? Number(p.original_price) : null });
  // What a plan's sets page lists: the paid sets, then the free sets of the same categories (matched by name), as in the app.
  // Form links stay on the server: these sets are not unlocked yet.
  const plain = (name) => String(name || "").replace(/\s+/g, "").toLowerCase();
  const contents = (list, names, pkgIds, showCat) => {
    const cats = new Set([...names, ...list.map((t) => t.category && label(t.category_id, t.category))].map(plain).filter(Boolean));
    const meta = (t) => [t.question_count > 0 && count(Number(t.question_count), "question"), t.duration_seconds > 0 && formatDuration(t.duration_seconds)].filter(Boolean).join(" · ");
    return {
      rows: [
        ...list.map((t) => ({ id: t.id, title: t.title, folder: t.folder, meta: [showCat && t.category && label(t.category_id, t.category), meta(t)].filter(Boolean).join(" · "), end: "lock" })),
        ...freeSets.filter((t) => cats.has(plain(t.category))).map((t) => ({ id: t.id, title: t.title, folder: t.folder, meta: meta(t), strong: true, href: `/customer/test/${t.id}`, end: "free" })),
      ],
      docs: [...new Map(pdfs.filter((d) => pkgIds.includes(d.package_id)).map((d) => [d.id, d])).values()],
    };
  };
  const linkName = (c) => (linkOf(c)?.link_id ? catName.get(c) : "");
  // Plan data for components/BuyCard.js. Active packages never get here: they are filtered out below.
  const pkgVariant = (p) => {
    const own = mine.find((m) => m.package_id === p.id);
    const several = pkgNames(p).length > 1;
    return {
      key: `p${p.id}`,
      id: p.id,
      name: p.name,
      note: several ? p.name : "",
      ...prices(p),
      description: p.description || "",
      ...contents(info(p).list, [...pkgNames(p), linkName(pkgCat(p))], [p.id], several),
      pending: own?.status === "pending",
      purchaseId: own?.status === "pending" ? own.id : null,
    };
  };

  // A grouped category counts as bought when its category-wide package, or every set in it, is active.
  const groupActive = (c, list) => {
    const cp = catPkg.get(c);
    const cpOwn = cp && mine.find((m) => m.package_id === cp.id);
    return cpOwn?.status === "active" || list.every((x) => mine.some((m) => m.package_id === x.id && m.status === "active"));
  };

  const groupVariant = (c, list) => {
    const cp = catPkg.get(c);
    const cpOwn = cp && mine.find((m) => m.package_id === cp.id);
    return {
      key: `c${c}`,
      category: c,
      name: label(c, catName.get(c)),
      note: "",
      ...prices(list[0]),
      description: "",
      ...contents([...new Map(list.flatMap((x) => info(x).list).map((t) => [t.id, t])).values()].sort(order), [linkName(c)], list.map((x) => x.id), false),
      pending: cpOwn?.status === "pending" || list.every((x) => mine.some((m) => m.package_id === x.id)),
      // Requests made set by set are several purchases, so only the category-wide one can be cancelled here.
      purchaseId: cpOwn?.status === "pending" ? cpOwn.id : null,
    };
  };

  // Cards follow the admin's category order (a package ranks by its earliest category).
  // Bought (approved, not expired) packages live under My Packages, so they are left out here, as in the app.
  const pkgRank = (p) => { const { cats, setCats } = info(p); return Math.min(1e9, ...cats.map((c) => rank(c.category_id)), ...setCats.map(rank)); };
  // A card tied to exactly one category carries that category's link (copies made by "Copy category", e.g. 1/2/3 week packages).
  const pkgCat = (p) => { const { cats, setCats } = info(p); const ids = [...cats.map((c) => c.category_id), ...setCats]; return ids.length === 1 ? ids[0] : null; };
  const linkOf = (c) => (c != null ? catLink.get(c) ?? null : null);
  const all = [
    ...[...groups].filter(([c, list]) => !groupActive(c, list)).map(([c, list]) => ({ r: rank(c), id: list[0].id, cat: label(c, catName.get(c)), find: list[0].name, link: linkOf(c), days: list[0].days, price: list[0].price, variant: groupVariant(c, list) })),
    ...standalone.filter((p) => !mine.some((m) => m.package_id === p.id && m.status === "active")).map((p) => ({ r: pkgRank(p), id: p.id, cat: pkgNames(p).join(", ") || p.name, find: p.name, link: linkOf(pkgCat(p)), days: p.days, price: p.price, variant: pkgVariant(p) })),
  ].sort((a, b) => a.r - b.r || a.id - b.id);
  // Linked cards merge into one card (at the first one's place) with a plan tile per length/price.
  const byLink = new Map();
  for (const e of all) if (e.link?.link_id) byLink.set(e.link.link_id, [...(byLink.get(e.link.link_id) || []), e]);
  const entries = [];
  for (const e of all) {
    const m = e.link?.link_id ? byLink.get(e.link.link_id) : null;
    if (!m || m.length === 1) { entries.push({ ...e, key: e.variant.key, variants: [e.variant] }); continue; }
    if (m[0] !== e) continue;
    const vs = [...m].sort((a, b) => (Number(a.days) || 1e9) - (Number(b.days) || 1e9) || Number(a.price) - Number(b.price) || a.id - b.id);
    const lead = [...m].sort((a, b) => (Number(a.link.link_rank) || 0) - (Number(b.link.link_rank) || 0))[0];
    const cat = catName.get(lead.link.id) || lead.cat;
    entries.push({ key: `link:${e.link.link_id}`, cat, find: vs.map((v) => `${v.cat} ${v.find}`).join(" "), variants: vs.map((v) => v.variant) });
  }

  const entry = entries.find((e) => e.variants.some((v) => v.key === setsView));
  if (entry) {
    const v = entry.variants.find((x) => x.key === setsView);
    const here = `/customer/packages?sets=${v.key}`;
    // Going back keeps the plan that was chosen on the card.
    const back = entry.variants.length > 1 ? `/customer/packages?plan=${v.key}` : "/customer/packages";
    return pdfView && v.docs.length > 0
      ? <PdfsPage docs={v.docs} backHref={here} locked />
      : <SetsPage title={entry.cat} note={v.note} description={v.description} rows={v.rows.map((r) => (r.href ? { ...r, href: withFrom(r.href, here) } : r))} pdfCount={v.docs.length} pdfHref={`${here}&pdfs=1`} backHref={back} />;
  }
  // The cards only need the number of sets. Prices are not even sent to the browser while Buy Now is off.
  const forCard = ({ rows, docs, description, price, oldPrice, ...v }) => ({ ...v, setCount: rows.length, ...(buy && { price, oldPrice }) });
  const emptyTitle = buy ? "Nothing to buy right now" : "No packages right now";
  const ownedText = `Your ${buy ? "purchased" : "active"} packages are under My Packages.`;
  const options = [...new Set(entries.map((e) => e.cat))];

  return (
    <>
      <header className="bp-hero">
        <h1>{buy ? "Choose your package" : "Explore packages"}</h1>
      </header>
      <div className="cx-sheet">
        <CxSearch options={options}>
          {entries.map((e) => <BuyCard key={e.key} heading={e.cat} find={e.find} variants={e.variants.map(forCard)} buy={buy} />)}
        </CxSearch>
        {entries.length === 0 && (<>
          <div className="cx-mob"><CxEmpty icon={buy ? <MdIcon name="store" size={34} /> : <BuyIcon name="book" size={34} />} title={emptyTitle} text={onSale.length > 0 ? ownedText : "New packages will show up here."} /></div>
          <div className="card empty cx-desk">
            <b>{emptyTitle}</b>
            {onSale.length > 0 && <div className="muted">{ownedText}</div>}
          </div>
        </>)}
      </div>
    </>
  );
}
