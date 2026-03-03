import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

declare global {
  var orchardSqlClient: ReturnType<typeof postgres> | undefined;
}

export function getDb() {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    return null;
  }

  const sql = globalThis.orchardSqlClient ?? postgres(databaseUrl, { prepare: false });

  if (!globalThis.orchardSqlClient) {
    globalThis.orchardSqlClient = sql;
  }

  return drizzle(sql);
}
