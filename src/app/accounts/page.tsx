import Link from "next/link";
import { Sheet } from "@/components/sheet";
import { requireAdmin } from "@/lib/access";
import { peopleItems } from "@/lib/find";
import { load } from "@/lib/load";
import { getT } from "@/lib/server-language";
import { FrameDefs } from "../(tree)/frame";
import { familyName } from "@/lib/world";
import { AccountRow, NewAccount } from "./forms";

export default async function Accounts() {
  const [me, { graph, linked, owners, accounts }] = await Promise.all([requireAdmin(), load()]);
  const t = await getT();
  const looksAfter = (id: string) => owners.filter((o) => o.userId === id).map((o) => graph.family(o.familyId)).flatMap((f) => (f ? familyName(f, t) : [])).sort();
  const people = peopleItems(graph, t);
  const taken = [...linked.values()];
  const free = (mine?: string) => people.filter((p) => p.id === mine || !taken.includes(p.id));
  return (
    <Sheet wide>
      <h1>{t("Accounts")}</h1>
      <FrameDefs />
      <p>{t("Each person sees their own family, the families joined to it by marriage, and those joined to these. Choose their person in the tree, or they won’t see any family. It also lets them edit that person’s family.")}</p>
      <NewAccount people={free()} />
      <ul className="accounts">
        {accounts.map((a) => (
          <AccountRow key={a.id} account={{ id: a.id, name: a.name, email: a.email, off: a.off, personId: linked.get(a.id) ?? "", families: looksAfter(a.id) }} mine={a.id === me.id} people={free(linked.get(a.id))} />
        ))}
      </ul>
      <Link href="/">{t("Back")}</Link>
    </Sheet>
  );
}
