import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

// Keep one pool while the dev server reloads files
const store = globalThis as unknown as { pool?: Pool };
export const pool = (store.pool ??= new Pool({ connectionString: process.env.DATABASE_URL }));

export const db = drizzle(pool, { schema });
