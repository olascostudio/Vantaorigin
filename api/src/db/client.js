// One database connection for the process. The only input is DATABASE_URL.
//
// Two drivers, same Postgres:
//   postgres://...  a real server (docker compose, managed hosting, a VPS)
//   pglite://<dir>  Postgres compiled to WebAssembly, stored in a folder.
//                   Handy for development before Docker is installed; never
//                   used in production.
import { config, isProduction } from "../config.js";
import * as schema from "./schema.js";

const usePglite = config.DATABASE_URL.startsWith("pglite");

let db;
let execSql; // run one or more statements
let endConnection;
let ping;

if (usePglite) {
  if (isProduction) throw new Error("pglite is for development only");
  const { PGlite, types } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");

  const dir = config.DATABASE_URL.replace(/^pglite:\/\//, "") || ".pglite";
  // The real driver refuses a Date written straight into sql``, and this one
  // would take it, so a route could pass every test and fail in production.
  // Compare against the column instead: gte(table.column, date).
  const strict = (value) => {
    if (value instanceof Date) throw new TypeError("A raw Date in sql`` fails on the real driver");
    return String(value);
  };
  const client = new PGlite(dir, {
    serializers: { [types.TIMESTAMPTZ]: strict, [types.TIMESTAMP]: strict, [types.DATE]: strict },
  });
  await client.waitReady;

  db = drizzle(client, { schema });
  execSql = (text) => client.exec(text);
  endConnection = () => client.close();
  ping = () => client.query("SELECT 1");
} else {
  const postgres = (await import("postgres")).default;
  const { drizzle } = await import("drizzle-orm/postgres-js");

  // Connection poolers in transaction mode (Supabase port 6543, PgBouncer)
  // cannot keep prepared statements between queries.
  const pooled =
    config.DATABASE_URL.includes(":6543/") || config.DATABASE_URL.includes("pgbouncer=true");

  const sql = postgres(config.DATABASE_URL, {
    max: isProduction ? 10 : 4,
    prepare: !pooled,
    // Hosted Postgres always wants TLS; a local container does not offer it.
    ssl: /localhost|127.0.0.1/.test(config.DATABASE_URL) || config.DATABASE_URL.includes("sslmode=disable")
      ? false
      : "require",
  });

  db = drizzle(sql, { schema });
  execSql = (text) => sql.unsafe(text);
  endConnection = () => sql.end({ timeout: 1 });
  ping = () => sql`SELECT 1`;
}

export { db, execSql, endConnection, ping, schema };
