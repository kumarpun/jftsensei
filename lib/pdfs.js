import { query } from "@/lib/db";

// PDFs the admin uploads for customers; shown on the Free Sets tab while visible.
// kind groups them on the customer side: a comma list of "learning" and/or "interview", so one PDF can sit in both.
// The file lives in Vercel Blob (blob_url) when BLOB_READ_WRITE_TOKEN is set; otherwise, and for older uploads,
// the bytes live in pdf_files so listing queries never load them.
let ready;
export const ensurePdfs = () =>
  (ready ??= query(
    "CREATE TABLE IF NOT EXISTS pdfs (id INT AUTO_INCREMENT PRIMARY KEY, title VARCHAR(200) NOT NULL, size INT NOT NULL DEFAULT 0, visible TINYINT(1) NOT NULL DEFAULT 1, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)"
  )
    .then(() => query("ALTER TABLE pdfs ADD COLUMN kind VARCHAR(20) NOT NULL DEFAULT 'learning'").catch((e) => { if (!/duplicate column/i.test(String(e?.message))) throw e; }))
    .then(() => query("ALTER TABLE pdfs ADD COLUMN blob_url VARCHAR(1000) NULL").catch((e) => { if (!/duplicate column/i.test(String(e?.message))) throw e; }))
    .then(() => query("ALTER TABLE pdfs ADD COLUMN position INT NULL").catch((e) => { if (!/duplicate column/i.test(String(e?.message))) throw e; }))
    .then(() => query(
      "CREATE TABLE IF NOT EXISTS pdf_files (pdf_id INT PRIMARY KEY, data LONGBLOB NOT NULL, FOREIGN KEY (pdf_id) REFERENCES pdfs(id) ON DELETE CASCADE)"
    ))
    .catch((e) => {
      ready = null;
      throw e;
    }));

export const PDF_MAX = 20 * 1024 * 1024;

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
  return query(`SELECT id, title, kind, size, visible, blob_url, created_at FROM pdfs ${ORDER}`);
}

export async function visiblePdfs() {
  await ensurePdfs();
  return query(`SELECT id, title, kind, size, blob_url, created_at FROM pdfs WHERE visible = 1 ${ORDER}`);
}

export const fmtSize = (n) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
