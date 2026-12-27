import { query } from "@/lib/db";
import { subNameMap } from "@/lib/linked";
import { packagePdfs, pdfSlot } from "@/lib/pdfs";
import { route, json } from "@/lib/api";
import { categoryRank, setOrder } from "@/lib/categories";

export const GET = route(async ({ user }) => {
  const label = await subNameMap();
  const rank = await categoryRank();
  const [purchases, tests, pdfs, pkgCats, catRows] = await Promise.all([
    query(
      `SELECT pu.id, pu.package_id, pu.status, pu.expires_at, p.name, p.days,
              (pu.status = 'active' AND pu.expires_at > NOW()) AS live,
              TIMESTAMPDIFF(SECOND, NOW(), pu.expires_at) AS secs_left
       FROM purchases pu JOIN packages p ON p.id = pu.package_id
       WHERE pu.user_id = ? AND pu.status <> 'rejected' ORDER BY pu.id DESC`,
      [user.id]
    ),
    query(
      `SELECT pc.package_id, t.id, t.title, t.category, t.category_id, t.folder, t.position, t.form_url, t.duration_seconds, (SELECT COUNT(*) FROM questions q WHERE q.test_id = t.id) AS question_count FROM package_categories pc
       JOIN tests t ON t.category_id = pc.category_id AND t.is_published = 1
       UNION
       SELECT pt.package_id, t.id, t.title, t.category, t.category_id, t.folder, t.position, t.form_url, t.duration_seconds, (SELECT COUNT(*) FROM questions q WHERE q.test_id = t.id) AS question_count FROM package_tests pt
       JOIN tests t ON t.id = pt.test_id AND t.is_published = 1 ORDER BY id`
    ),
    packagePdfs(),
    query("SELECT package_id, category_id FROM package_categories"),
    query("SELECT id, name, link_id FROM categories ORDER BY link_rank, id"),
  ]);
  // Current name of the one category a package belongs to, as its Buy Packages card shows it: linked categories use the
  // lead (lowest link_rank) one's name. The package's own name is fixed at creation, so it goes stale when the category is renamed.
  const titleOf = (pkgId) => {
    const ids = new Set([...pkgCats, ...tests].filter((r) => r.package_id === pkgId && r.category_id != null).map((r) => Number(r.category_id)));
    if (ids.size !== 1) return null;
    const cat = catRows.find((c) => ids.has(Number(c.id)));
    if (!cat) return null;
    return cat.link_id ? catRows.find((c) => c.link_id === cat.link_id).name : label(cat.id, cat.name);
  };
  // Follow the admin's category order: sets by their category, purchases by their earliest category (newest first within a tie).
  const pkgRank = (id) => Math.min(1e9, ...tests.filter((t) => t.package_id === id).map((t) => rank(t.category_id)));
  tests.sort(await setOrder()); // admin set order (folders, then position)
  purchases.sort((a, b) => pkgRank(a.package_id) - pkgRank(b.package_id) || b.id - a.id);
  const slot = await pdfSlot();
  return json({
    purchases: purchases.map((p) => {
      const live = Boolean(Number(p.live));
      return {
        id: p.id,
        packageId: p.package_id,
        name: p.name,
        title: titleOf(p.package_id), // null when the package covers several categories
        days: p.days,
        // "active" (live) | "pending" | "expired"
        status: live ? "active" : p.status === "pending" ? "pending" : "expired",
        expiresAt: p.expires_at,
        secondsLeft: live ? Math.max(0, Number(p.secs_left)) : null,
        tests: tests.filter((t) => t.package_id === p.package_id).sort((a, b) => rank(a.category_id) - rank(b.category_id)).map((t) => ({ id: t.id, title: t.title, category: label(t.category_id, t.category), folder: t.folder || null, formUrl: t.form_url, durationSeconds: t.duration_seconds, questionCount: Number(t.question_count) })),
        // PDFs of the package's categories, only while it is active; fetch url with the Bearer header.
        pdfs: live ? pdfs.filter((d) => d.package_id === p.package_id).map((d) => ({ id: d.id, title: d.title, size: Number(d.size), url: `/pdf/${d.id}` })) : [],
        // Folder name the PDFs group is shown just before; null = after all folders.
        pdfsBeforeFolder: live ? slot(tests.filter((t) => t.package_id === p.package_id).sort((a, b) => rank(a.category_id) - rank(b.category_id)), pdfs.filter((d) => d.package_id === p.package_id)) : null,
      };
    }),
  });
});
