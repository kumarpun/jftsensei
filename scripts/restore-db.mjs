// Restore a backup made by scripts/backup-db.mjs.
// Usage: npm run db:restore -- backups/<file>.sql.gz [--db=<database>] --yes=<database>
//
// WARNING: every table in the backup is DROPPED and re-created in the target database, so its current data is replaced.
// The target is DB_NAME from .env unless --db is given. To be safe, restore into a new, empty database first
// (e.g. --db=mocktest_restore --yes=mocktest_restore), check it, and only then restore over the live one.
import mysql from "mysql2/promise";
import { createReadStream, existsSync } from "node:fs";
import { createGunzip } from "node:zlib";
import { createInterface } from "node:readline";

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--"));
const opt = (k) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const target = opt("db") || process.env.DB_NAME;

if (!file || !existsSync(file)) {
  console.error("Usage: npm run db:restore -- backups/<file>.sql.gz [--db=<database>] --yes=<database>");
  process.exit(1);
}
if (opt("yes") !== target) {
  console.error(`This replaces all backed-up tables in database "${target}" on ${process.env.DB_HOST}.`);
  console.error(`To confirm, run again with --yes=${target}`);
  process.exit(1);
}

const conn = await mysql.createConnection({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === "true" ? { minVersion: "TLSv1.2", rejectUnauthorized: true } : undefined,
});

try {
  await conn.query(`CREATE DATABASE IF NOT EXISTS ${conn.escapeId(target)}`);
  await conn.query(`USE ${conn.escapeId(target)}`);
  let n = 0;
  const lines = createInterface({ input: createReadStream(file).pipe(createGunzip()), crlfDelay: Infinity });
  for await (const line of lines) {
    if (!line.trim() || line.startsWith("--")) continue;
    await conn.query(line);
    if (++n % 50 === 0) process.stdout.write(`\r  ${n} statements…`);
  }
  console.log(`\nRestored ${file} into "${target}" (${n} statements).`);
} catch (e) {
  console.error("\nRestore failed:", e.message);
  process.exitCode = 1;
} finally {
  await conn.query("SET FOREIGN_KEY_CHECKS=1").catch(() => {});
  await conn.end();
}
