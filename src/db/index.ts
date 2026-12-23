import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

// The same strict check of the server's certificate as today, said by its full name so pg doesn't warn about it
const url = process.env.DATABASE_URL?.replace(/sslmode=(prefer|require|verify-ca)\b/, "sslmode=verify-full");

// Keep one pool while the dev server reloads files
const store = globalThis as unknown as { pool?: Pool };
export const pool = (store.pool ??= new Pool({ connectionString: url }));

export const db = drizzle(pool, { schema });
