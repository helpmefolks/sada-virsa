import { asc } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/db";
import { user } from "@/db/schema";
import { Sheet } from "@/components/sheet";
import { requireAdmin } from "@/lib/access";
import { lifespan } from "@/lib/dates";
import { load } from "@/lib/load";
import { nameOf } from "@/lib/world";
import { AccountRow, NewAccount } from "./forms";

export default async function Accounts() {
  const me = await requireAdmin();
  const accounts = await db
    .select({ id: user.id, name: user.name, email: user.email, off: user.banned })
    .from(user)
    .orderBy(asc(user.name));
  const { graph, linked, owners } = await load();
  const looksAfter = (id: string) => owners.filter((o) => o.userId === id).flatMap((o) => graph.family(o.familyId)?.surname ?? []).sort();
  const people = graph.people
    .map((p) => ({ id: p.id, label: [nameOf(p), graph.family(p.homeFamilyId)?.surname, lifespan(p)].filter(Boolean).join(", ") }))
    .sort((a, b) => a.label.localeCompare(b.label));
  return (
    <Sheet wide>
      <h1>Accounts</h1>
      <p>Everyone here can see all the families.</p>
      <NewAccount />
      <ul className="accounts">
        {accounts.map((a) => (
          <AccountRow key={a.id} account={{ ...a, personId: linked.get(a.id) ?? "", families: looksAfter(a.id) }} mine={a.id === me.id} people={people} />
        ))}
      </ul>
      <Link href="/">Back</Link>
    </Sheet>
  );
}
