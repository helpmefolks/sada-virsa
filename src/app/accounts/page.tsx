import { asc } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/db";
import { user } from "@/db/schema";
import { Sheet } from "@/components/sheet";
import { requireAdmin } from "@/lib/access";
import { peopleItems } from "@/lib/find";
import { load } from "@/lib/load";
import { getT } from "@/lib/server-language";
import { FrameDefs } from "../(tree)/frame";
import { familyName } from "@/lib/world";
import { AccountRow, NewAccount } from "./forms";

export default async function Accounts() {
  const me = await requireAdmin();
  const t = await getT();
  const accounts = await db
    .select({ id: user.id, name: user.name, email: user.email, off: user.banned })
    .from(user)
    .orderBy(asc(user.name));
  const { graph, linked, owners } = await load();
  const looksAfter = (id: string) => owners.filter((o) => o.userId === id).map((o) => graph.family(o.familyId)).flatMap((f) => (f ? familyName(f, t) : [])).sort();
  const people = peopleItems(graph, t);
  const taken = [...linked.values()];
  const free = (mine?: string) => people.filter((p) => p.id === mine || !taken.includes(p.id));
  return (
    <Sheet wide>
      <h1>{t("Accounts")}</h1>
      <FrameDefs />
      <p>{t("Everyone here can see all the families. Choosing their person in the tree also lets them edit that person’s family.")}</p>
      <NewAccount people={free()} />
      <ul className="accounts">
        {accounts.map((a) => (
          <AccountRow key={a.id} account={{ ...a, personId: linked.get(a.id) ?? "", families: looksAfter(a.id) }} mine={a.id === me.id} people={free(linked.get(a.id))} />
        ))}
      </ul>
      <Link href="/">{t("Back")}</Link>
    </Sheet>
  );
}
