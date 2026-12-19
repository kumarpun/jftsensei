import { query } from "@/lib/db";

// PDFs the admin uploads for customers; shown on the Free Sets tab while visible.
// The file bytes live in pdf_files so listing queries never load the blobs.
let ready;
export const ensurePdfs = () =>
  (ready ??= query(
    "CREATE TABLE IF NOT EXISTS pdfs (id INT AUTO_INCREMENT PRIMARY KEY, title VARCHAR(200) NOT NULL, size INT NOT NULL DEFAULT 0, visible TINYINT(1) NOT NULL DEFAULT 1, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)"
  )
    .then(() => query(
      "CREATE TABLE IF NOT EXISTS pdf_files (pdf_id INT PRIMARY KEY, data LONGBLOB NOT NULL, FOREIGN KEY (pdf_id) REFERENCES pdfs(id) ON DELETE CASCADE)"
    ))
    .catch((e) => {
      ready = null;
      throw e;
    }));

export const PDF_MAX = 20 * 1024 * 1024;

export async function allPdfs() {
  await ensurePdfs();
  return query("SELECT id, title, size, visible, created_at FROM pdfs ORDER BY id DESC");
}

export async function visiblePdfs() {
  await ensurePdfs();
  return query("SELECT id, title, size, created_at FROM pdfs WHERE visible = 1 ORDER BY id DESC");
}

export const fmtSize = (n) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
