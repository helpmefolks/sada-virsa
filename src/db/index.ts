import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

// The same strict check of the server's certificate as today, said by its full name so pg doesn't warn about it
const url = process.env.DATABASE_URL?.replace(/sslmode=(prefer|require|verify-ca)\b/, "sslmode=verify-full");

// Keep one pool while the dev server reloads files
const store = globalThis as unknown as { pool?: Pool };
export const pool = (store.pool ??= open());

// Connecting takes far longer than asking, so connections stay open between clicks. Neon goes to sleep after 5 quiet minutes, so they close before that.
// Questions asked at the same time over one connection travel together (pipeline).
function open() {
  const made = new Pool({ connectionString: url, pipeline: true, keepAlive: true, idleTimeoutMillis: 4 * 60_000 });
  made.on("error", () => {}); // a waiting connection was cut. The pool drops it and opens another when needed.
  return made;
}

export const db = drizzle(pool, { schema });

// For many reads at once: one connection, one trip
export async function oneTrip<T>(read: (ask: Pick<typeof db, "select">) => Promise<T>) {
  const client = await pool.connect();
  try {
    return await read(drizzle(client, { schema }));
  } finally {
    client.release();
  }
}
