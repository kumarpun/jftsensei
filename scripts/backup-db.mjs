// Full database backup: every table's structure and rows as one gzipped .sql file in backups/.
// Usage: npm run db:backup   (reads DB_* from .env; read-only, safe to run any time)
// Restore with: npm run db:restore -- backups/<file>.sql.gz   (see scripts/restore-db.mjs)
//
// Each statement is written on a single line, so the restore script can replay it line by line.
// The dump runs inside one consistent snapshot, so tables match each other even if the app is in use.
import mysql from "mysql2";
import { createWriteStream, mkdirSync } from "node:fs";
import { createGzip } from "node:zlib";
import { once } from "node:events";

const BATCH = 200; // rows per INSERT statement

const conn = mysql.createConnection({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ssl: process.env.DB_SSL === "true" ? { minVersion: "TLSv1.2", rejectUnauthorized: true } : undefined,
  dateStrings: true, // keep DATETIME values exactly as stored (no timezone shifts)
  supportBigNumbers: true,
  bigNumberStrings: true,
});
const db = conn.promise();

const stamp = new Date().toISOString().replace(/[:T]/g, "-").slice(0, 19);
mkdirSync("backups", { recursive: true });
const file = `backups/${process.env.DB_NAME}-${stamp}.sql.gz`;
const gz = createGzip();
const done = once(gz.pipe(createWriteStream(file)), "finish");
const write = async (s) => { if (!gz.write(s)) await once(gz, "drain"); };

// A value as SQL: JSON columns arrive parsed, so turn them back into text; everything else via mysql2's escape.
const lit = (v) => (v !== null && typeof v === "object" && !Buffer.isBuffer(v) ? conn.escape(JSON.stringify(v)) : conn.escape(v));
const oneLine = (sql) => sql.replace(/\r?\n\s*/g, " ");

try {
  await db.query("START TRANSACTION WITH CONSISTENT SNAPSHOT");
  const [tables] = await db.query("SHOW FULL TABLES WHERE Table_type = 'BASE TABLE'");
  const names = tables.map((r) => Object.values(r)[0]);

  await write(`-- Backup of ${process.env.DB_NAME} taken ${new Date().toISOString()} (${names.length} tables)\n`);
  await write("SET FOREIGN_KEY_CHECKS=0;\n");

  for (const t of names) {
    const [[create]] = await db.query("SHOW CREATE TABLE ??", [t]);
    await write(`DROP TABLE IF EXISTS ${conn.escapeId(t)};\n${oneLine(create["Create Table"])};\n`);

    let rows = 0;
    let batch = [];
    let cols = null;
    const flush = async () => {
      if (!batch.length) return;
      await write(`INSERT INTO ${conn.escapeId(t)} (${cols}) VALUES ${batch.join(",")};\n`);
      batch = [];
    };
    const stream = conn.query(`SELECT * FROM ${conn.escapeId(t)}`).stream();
    for await (const row of stream) {
      cols ??= Object.keys(row).map((c) => conn.escapeId(c)).join(",");
      batch.push(`(${Object.values(row).map(lit).join(",")})`);
      rows++;
      if (batch.length >= BATCH) await flush();
    }
    await flush();
    console.log(`  ${t}: ${rows} rows`);
  }

  await write("SET FOREIGN_KEY_CHECKS=1;\n-- end of backup\n");
  await db.query("COMMIT");
  gz.end();
  await done;
  console.log(`\nBackup saved: ${file}`);
} catch (e) {
  console.error("Backup failed:", e.message);
  process.exitCode = 1;
  gz.end();
} finally {
  conn.end();
}
