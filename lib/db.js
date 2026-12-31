import mysql from "mysql2/promise";

const pool =
  globalThis._mysqlPool ??
  (globalThis._mysqlPool = mysql.createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    ssl: process.env.DB_SSL === "true" ? { minVersion: "TLSv1.2", rejectUnauthorized: true } : undefined,
    connectionLimit: 10,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10000,
    maxIdle: 10,
    idleTimeout: 60000,
  }));

export async function query(sql, params = []) {
  const [rows] = await pool.query(sql, params);
  return rows;
}

export async function queryOne(sql, params = []) {
  const rows = await query(sql, params);
  return rows[0] ?? null;
}

// True when every table and column in the probe (a "SELECT … LIMIT 0") exists. Lets the ensure… helpers
// skip their chain of CREATE/ALTER statements with one round trip.
export const schemaReady = (probe) =>
  query(probe).then(() => true, (e) => {
    if (e?.code === "ER_NO_SUCH_TABLE" || e?.code === "ER_BAD_FIELD_ERROR") return false;
    throw e;
  });

export default pool;
