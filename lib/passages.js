import { query } from "@/lib/db";

// A passage is a shared paragraph and/or image that one or more questions of a set are about (questions.passage_id).
// Those questions share one number on screen and are shown together as (a), (b)…
// Like questions, a hosted image is in image_url; otherwise the bytes are in `data`, served by /img/p/<id>.
let ready;
export const ensurePassages = () =>
  (ready ??= query(
    `CREATE TABLE IF NOT EXISTS passages (
       id INT AUTO_INCREMENT PRIMARY KEY,
       test_id INT NOT NULL,
       instruction TEXT,
       body TEXT,
       has_image TINYINT(1) NOT NULL DEFAULT 0,
       image_url VARCHAR(500) NULL,
       mime VARCHAR(50) NULL,
       data MEDIUMBLOB NULL,
       FOREIGN KEY (test_id) REFERENCES tests(id) ON DELETE CASCADE
     )`
  )
    .then(() => query("ALTER TABLE questions ADD COLUMN passage_id INT NULL").catch((e) => { if (!/duplicate column/i.test(String(e?.message))) throw e; }))
    .catch((e) => {
      ready = null;
      throw e;
    }));

// Adds `passage` ({ id, instruction, body, image } or null) to question rows that carry a passage_id.
export async function withPassages(rows) {
  const ids = [...new Set(rows.map((r) => r.passage_id).filter(Boolean))];
  const found = ids.length ? await query("SELECT id, instruction, body, has_image, image_url FROM passages WHERE id IN (?)", [ids]) : [];
  const byId = new Map(found.map((p) => [p.id, {
    id: p.id,
    instruction: p.instruction || "",
    body: p.body || "",
    image: p.has_image ? p.image_url || `/img/p/${p.id}` : null,
  }]));
  return rows.map((r) => ({ ...r, passage: byId.get(r.passage_id) ?? null }));
}
