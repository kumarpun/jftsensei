import { query, schemaReady } from "@/lib/db";
import { categoryGatedSql } from "@/lib/access";

// PDFs the admin uploads for customers; shown on the Free Sets tab while visible.
// kind groups them on the customer side: a comma list of "learning" and/or "interview", so one PDF can sit in both.
// A PDF with a category_id belongs to that category instead (added in its admin pop-up) and has no kind on screen:
// customers see it with the category's sets. origin_id is set on copies made by "Copy category", like tests.origin_id.
// The file lives in Vercel Blob (blob_url) when BLOB_READ_WRITE_TOKEN is set; otherwise, and for older uploads,
// the bytes live in pdf_files so listing queries never load them.
let ready;
export const ensurePdfs = () =>
  (ready ??= schemaReady("SELECT p.kind, p.blob_url, p.position, p.category_id, p.origin_id, c.pdf_position, f.pdf_id FROM pdfs p, categories c, pdf_files f LIMIT 0")
    .then((ok) => ok || addPdfs())
    .catch((e) => {
      ready = null;
      throw e;
    }));
const addPdfs = () =>
  query(
    "CREATE TABLE IF NOT EXISTS pdfs (id INT AUTO_INCREMENT PRIMARY KEY, title VARCHAR(200) NOT NULL, size INT NOT NULL DEFAULT 0, visible TINYINT(1) NOT NULL DEFAULT 1, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)"
  )
    .then(() => query("ALTER TABLE pdfs ADD COLUMN kind VARCHAR(20) NOT NULL DEFAULT 'learning'").catch((e) => { if (!/duplicate column/i.test(String(e?.message))) throw e; }))
    .then(() => query("ALTER TABLE pdfs ADD COLUMN blob_url VARCHAR(1000) NULL").catch((e) => { if (!/duplicate column/i.test(String(e?.message))) throw e; }))
    .then(() => query("ALTER TABLE pdfs ADD COLUMN position INT NULL").catch((e) => { if (!/duplicate column/i.test(String(e?.message))) throw e; }))
    .then(() => query("ALTER TABLE pdfs ADD COLUMN category_id INT NULL").catch((e) => { if (!/duplicate column/i.test(String(e?.message))) throw e; }))
    .then(() => query("ALTER TABLE pdfs ADD COLUMN origin_id INT NULL").catch((e) => { if (!/duplicate column/i.test(String(e?.message))) throw e; }))
    .then(() => query("ALTER TABLE categories ADD COLUMN pdf_position INT NULL").catch((e) => { if (!/duplicate column/i.test(String(e?.message))) throw e; }))
    .then(() => query(
      "CREATE TABLE IF NOT EXISTS pdf_files (pdf_id INT PRIMARY KEY, data LONGBLOB NOT NULL, FOREIGN KEY (pdf_id) REFERENCES pdfs(id) ON DELETE CASCADE)"
    ));

export const PDF_MAX = 12 * 1024 * 1024;

// On Vercel the connected store sets BLOB_STORE_ID (OIDC auth); locally a BLOB_READ_WRITE_TOKEN works too.
export const blobEnabled = () => Boolean(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);
// Only accept URLs from our Blob store, so a crafted form value can't point customers elsewhere.
export const isBlobUrl = (url) => {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && u.hostname.endsWith(".blob.vercel-storage.com");
  } catch {
    return false;
  }
};

export const PDF_KINDS = { learning: "Learning", interview: "Interview questions" };
// Parses the stored comma list (or a list of form values) into valid kinds; never empty, defaults to learning.
export const pdfKinds = (raw) => {
  const list = (Array.isArray(raw) ? raw : String(raw || "").split(",")).map((k) => String(k).trim());
  const kinds = Object.keys(PDF_KINDS).filter((k) => list.includes(k));
  return kinds.length ? kinds : ["learning"];
};

// Admin-set order (drag on /admin/pdfs) first; PDFs never placed yet (position NULL, e.g. new uploads) lead, newest first.
const ORDER = "ORDER BY position IS NOT NULL, position, id DESC";

export async function allPdfs() {
  await ensurePdfs();
  return query(`SELECT id, title, kind, size, visible, blob_url, created_at FROM pdfs WHERE category_id IS NULL ${ORDER}`);
}

export async function visiblePdfs() {
  await ensurePdfs();
  return query(`SELECT id, title, kind, size, blob_url, created_at FROM pdfs WHERE visible = 1 AND category_id IS NULL ${ORDER}`);
}

// Every category's PDFs, for the admin category pop-ups.
export async function allCategoryPdfs() {
  await ensurePdfs();
  return query(`SELECT id, title, size, visible, category_id FROM pdfs WHERE category_id IS NOT NULL ${ORDER}`);
}

// The admin drags a category's "PDFs" folder among its set folders. It is not a row in folders: its place is
// categories.pdf_position (NULL = never dragged), numbered together with folders.position. This name stands for it in
// saveFolderOrder; real folder names are trimmed, so the leading space keeps it from matching one.
export const PDF_FOLDER = " PDFs";

// Where customers see a package's PDFs. Returns (sets, docs) => the name of the folder they go before, or null for last.
// sets and docs are the package's rows, sets already in display order.
export async function pdfSlot() {
  const rows = await query("SELECT category_id, name, position FROM folders");
  const pos = new Map(rows.map((r) => [`${r.category_id}:${r.name}`, Number(r.position) || 1e9]));
  return (sets, docs) => {
    const at = new Map(docs.filter((d) => d.pdf_position).map((d) => [d.category_id, Number(d.pdf_position)]));
    return sets.find((t) => t.folder && at.has(t.category_id) && (pos.get(`${t.category_id}:${t.folder}`) ?? 1e9) >= at.get(t.category_id))?.folder ?? null;
  };
}

// Shown PDFs of free categories (no paid set), with the category name. Pass through mergeLinkedFree like free sets.
export async function freeCategoryPdfs() {
  await ensurePdfs();
  return query(
    `SELECT p.id, p.title, p.size, p.category_id, p.origin_id, c.name AS category FROM pdfs p JOIN categories c ON c.id = p.category_id
     WHERE p.visible = 1 AND NOT ${categoryGatedSql("p.category_id")} ORDER BY p.position IS NOT NULL, p.position, p.id DESC`
  );
}

// Shown PDFs of the categories each package covers (as a whole or through one of its sets): rows of { package_id, id, title, size, category_id, pdf_position }.
export async function packagePdfs() {
  await ensurePdfs();
  return query(
    `SELECT m.package_id, p.id, p.title, p.size, p.category_id, c.pdf_position
     FROM (SELECT package_id, category_id FROM package_categories
           UNION SELECT pt.package_id, t.category_id FROM package_tests pt JOIN tests t ON t.id = pt.test_id) m
     JOIN pdfs p ON p.category_id = m.category_id JOIN categories c ON c.id = p.category_id
     WHERE p.visible = 1 ORDER BY p.position IS NOT NULL, p.position, p.id DESC`
  );
}

export const fmtSize = (n) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
