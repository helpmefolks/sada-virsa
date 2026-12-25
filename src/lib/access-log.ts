// The log of sign-ins, accounts and downloads. Who can edit, and who an account is in the tree, the database notes by itself.
import { sql } from "drizzle-orm";
import { db } from "@/db";
import type { accessDid } from "@/db/schema";

type Line = { by: string; did: (typeof accessDid)[number]; whom?: string; about?: string };

// Names are kept beside the ids, so a line still says who after the account is gone
export const accessLine = (on: Pick<typeof db, "execute">, { by, did, whom, about }: Line) =>
  on.execute(sql`insert into access_log (by_id, by_name, did, whom_id, whom_name, about)
    values (${by}, (select name from "user" where id = ${by}), ${did}, ${whom ?? null}, (select name from "user" where id = ${whom ?? null}), ${about ?? null})`);

// What it tells about has already happened, so a line that can't be written is no reason to fail
export async function noteAccess(line: Line) {
  await accessLine(db, line).catch((e) => console.error("Could not write to the access log", e instanceof Error ? e.name : e));
}
