import { GATED_SQL } from "@/lib/access";
import { Fragment } from "react";
import { durationLabel, subNameMap } from "@/lib/linked";
import VariantTabs from "@/components/VariantTabs";
import { query } from "@/lib/db";
import { requireRole } from "@/lib/session";
import BuyConfirm from "@/components/BuyConfirm";
import CxSearch from "@/components/CxSearch";
import { fmtDate } from "@/lib/dates";
import { categoryRank, setOrder } from "@/lib/categories";

export default async function BuyPackages() {
  const label = await subNameMap();
  const rank = await categoryRank();
  const catRows = await query("SELECT id, name, link_id, link_rank FROM categories");
  const catName = new Map(catRows.map((r) => [r.id, r.name]));
  const catLink = new Map(catRows.map((r) => [r.id, r]));
  const user = await requireRole("customer");
  const [packages, included, titles, mine, pkgCats] = await Promise.all([
    query("SELECT * FROM packages WHERE is_active = 1 ORDER BY price, id"),
    query(
    `SELECT pc.package_id, pc.category_id, MAX(t.category) AS category, COUNT(t.id) AS sets
     FROM package_categories pc JOIN tests t ON t.category_id = pc.category_id AND t.is_published = 1
     GROUP BY pc.package_id, pc.category_id ORDER BY category, pc.category_id`
  ),
    query(
    `SELECT pc.package_id, t.id, t.title, t.category, t.category_id, t.folder, t.position
     FROM package_categories pc JOIN tests t ON t.category_id = pc.category_id AND t.is_published = 1 WHERE ${GATED_SQL}
     UNION
     SELECT pt.package_id, t.id, t.title, t.category, t.category_id, t.folder, t.position
     FROM package_tests pt JOIN tests t ON t.id = pt.test_id AND t.is_published = 1 ORDER BY id`
  ),
    query(
    `SELECT package_id, status, expires_at FROM purchases
     WHERE user_id = ? AND (status = 'pending' OR (status = 'active' AND expires_at > NOW()))`,
    [user.id]),
    query(
    `SELECT pt.package_id, t.category_id, t.category FROM package_tests pt JOIN tests t ON t.id = pt.test_id WHERE t.category_id IS NOT NULL`
  ),
  ]);

  const order = await setOrder();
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
  // Search/filter label of a standalone package: its category names, else its own name (as in the app).
  const pkgLabel = (p) => {
    const { cats, setCats } = info(p);
    const names = [...new Set([...cats.map((c) => label(c.category_id, c.category)), ...setCats.map((c) => label(c, catName.get(c)))])];
    return names.length ? names.join(", ") : p.name;
  };
  // Category names shown in the Buy Now confirmation (none for a package without categories, as in the app).
  const buyCats = (p) => {
    const { cats, setCats } = info(p);
    return [...new Set([...cats.map((c) => label(c.category_id, c.category)), ...setCats.map((c) => label(c, catName.get(c)))])].join(", ");
  };
  const card = (p, bare) => {
    const { cats, list, setCats } = info(p);
    const own = mine.find((m) => m.package_id === p.id);
    const body = (
        <>
          {setCats.length > 0 && <h2 className="pkg-cat">{setCats.map((c) => label(c, catName.get(c))).join(", ")}</h2>}
          <div className="pkg-badges">
            <span className="pkg-badge solid">◷ {p.days} {p.days === 1 ? "day" : "days"}</span>
            <span className="pkg-badge">{list.length} {list.length === 1 ? "set" : "sets"}</span>
            {cats.map((c) => <span className="pkg-badge" key={c.category_id}>{String(c.sets).padStart(2, "0")} {label(c.category_id, c.category)}</span>)}
          </div>
          <h3 className="pkg-name">{p.name}</h3>
          <div className="pkg-buy">
            <div className="pkg-price">
              {p.original_price && <s>{Number(p.original_price)}</s>}
              <b>{Number(p.price)}</b>
            </div>
            {!own && (
              <BuyConfirm id={p.id} categories={buyCats(p)} name={p.name} days={p.days} price={Number(p.price)} />
            )}
            {own?.status === "pending" && <button className="pkg-btn" disabled>Requested</button>}
            {own?.status === "active" && <button className="pkg-btn" disabled>Active</button>}
          </div>
          {own?.status === "active" && <div className="muted pkg-note">Active until {fmtDate(own.expires_at)}</div>}
          {own?.status === "pending" && <div className="muted pkg-note">Waiting for admin approval after payment.</div>}
          <details className="pkg-more">
            <summary>Learn More</summary>
            {p.description && <p>{p.description}</p>}
            {list.length > 0 && <ul>{list.map((t) => <li key={t.id}>{t.title}{t.category && <span className="muted"> · {label(t.category_id, t.category)}</span>}{t.folder && <span className="muted"> · 📁 {t.folder}</span>}</li>)}</ul>}
            {!p.description && list.length === 0 && <p className="muted">No details yet.</p>}
          </details>
        </>
      );
    return bare ? body : <div className="pkg" key={p.id} data-cat={pkgLabel(p)} data-find={p.name}>{body}</div>;
  };

  // A grouped category counts as bought when its category-wide package, or every set in it, is active.
  const groupActive = (c, list) => {
    const cp = catPkg.get(c);
    const cpOwn = cp && mine.find((m) => m.package_id === cp.id);
    return cpOwn?.status === "active" || list.every((x) => mine.some((m) => m.package_id === x.id && m.status === "active"));
  };

  const groupCard = (c, list, bare) => {
          const p = list[0];
          const sets = list.flatMap((x) => info(x).list).sort(order);
          const cp = catPkg.get(c);
          const cpOwn = cp && mine.find((m) => m.package_id === cp.id);
          const owns = list.map((x) => mine.find((m) => m.package_id === x.id));
          const active = groupActive(c, list);
          const pending = !active && (cpOwn?.status === "pending" || owns.every((o) => o));
          const until = cpOwn?.status === "active" ? cpOwn.expires_at : owns[0]?.expires_at;
          const body = (
            <>
              <div className="pkg-badges">
                <span className="pkg-badge solid">◷ {p.days} {p.days === 1 ? "day" : "days"}</span>
                <span className="pkg-badge">{sets.length} {sets.length === 1 ? "set" : "sets"}</span>
              </div>
              <h3 className="pkg-name">{label(c, catName.get(c))}</h3>
              <div className="pkg-buy">
                <div className="pkg-price">
                  {p.original_price && <s>{Number(p.original_price)}</s>}
                  <b>{Number(p.price)}</b>
                </div>
                {!active && !pending && (
                  <BuyConfirm category={c} categories={label(c, catName.get(c))} name={label(c, catName.get(c))} days={p.days} price={Number(p.price)} />
                )}
                {pending && <button className="pkg-btn" disabled>Requested</button>}
                {active && <button className="pkg-btn" disabled>Active</button>}
              </div>
              {active && <div className="muted pkg-note">Active until {fmtDate(until)}</div>}
              {pending && <div className="muted pkg-note">Waiting for admin approval after payment.</div>}
              <details className="pkg-more">
                <summary>Learn More</summary>
                <ul>{sets.map((t) => <li key={t.id}>{t.title}{t.folder && <span className="muted"> · 📁 {t.folder}</span>}</li>)}</ul>
              </details>
            </>
          );
          return bare ? body : <div className="pkg" key={c} data-cat={label(c, catName.get(c))} data-find={p.name}>{body}</div>;
  };

  // Cards follow the admin's category order (a package ranks by its earliest category).
  // Bought (approved, not expired) packages live under My Packages, so they are left out here, as in the app.
  const pkgRank = (p) => { const { cats, setCats } = info(p); return Math.min(1e9, ...cats.map((c) => rank(c.category_id)), ...setCats.map(rank)); };
  // A card tied to exactly one category carries that category's link (copies made by "Copy category", e.g. 1/2/3 week packages).
  const pkgCat = (p) => { const { cats, setCats } = info(p); const ids = [...cats.map((c) => c.category_id), ...setCats]; return ids.length === 1 ? ids[0] : null; };
  const linkOf = (c) => (c != null ? catLink.get(c) ?? null : null);
  const all = [
    ...[...groups].filter(([c, list]) => !groupActive(c, list)).map(([c, list]) => ({ r: rank(c), id: list[0].id, cat: label(c, catName.get(c)), find: list[0].name, link: linkOf(c), days: list[0].days, price: list[0].price, node: groupCard(c, list), body: () => groupCard(c, list, true) })),
    ...standalone.filter((p) => !mine.some((m) => m.package_id === p.id && m.status === "active")).map((p) => ({ r: pkgRank(p), id: p.id, cat: pkgLabel(p), find: p.name, link: linkOf(pkgCat(p)), days: p.days, price: p.price, node: card(p), body: () => card(p, true) })),
  ].sort((a, b) => a.r - b.r || a.id - b.id);
  // Linked cards merge into one card (at the first one's place) with a pill per length/price.
  const byLink = new Map();
  for (const e of all) if (e.link?.link_id) byLink.set(e.link.link_id, [...(byLink.get(e.link.link_id) || []), e]);
  const entries = [];
  for (const e of all) {
    const m = e.link?.link_id ? byLink.get(e.link.link_id) : null;
    if (!m || m.length === 1) { entries.push(e); continue; }
    if (m[0] !== e) continue;
    const vs = [...m].sort((a, b) => (Number(a.days) || 1e9) - (Number(b.days) || 1e9) || Number(a.price) - Number(b.price) || a.id - b.id);
    const lead = [...m].sort((a, b) => (Number(a.link.link_rank) || 0) - (Number(b.link.link_rank) || 0))[0];
    const cat = catName.get(lead.link.id) || lead.cat;
    entries.push({
      ...e,
      cat,
      node: (
        <div className="pkg" key={`link:${e.link.link_id}`} data-cat={cat} data-find={vs.map((v) => `${v.cat} ${v.find}`).join(" ")}>
          <VariantTabs labels={vs.map((v) => [durationLabel(v.days), Number(v.price)].filter((x) => x != null).join(" · "))} itemClass="pkg-variant">
            {vs.map((v) => <Fragment key={v.id}>{v.body()}</Fragment>)}
          </VariantTabs>
        </div>
      ),
    });
  }
  const options = [...new Set(entries.map((e) => e.cat))];

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Packages</h1>
          <p className="muted">Choose a package to unlock its sets for a set number of days.</p>
        </div>
      </div>
      <CxSearch options={options}>
        <div className="grid cols-2">
          {entries.map((e) => e.node)}
        </div>
      </CxSearch>
      {onSale.length === 0 && <div className="card empty">No packages are on sale right now.</div>}
      {onSale.length > 0 && entries.length === 0 && <div className="card empty">You already have every package. Find them under My Packages.</div>}
    </>
  );
}
