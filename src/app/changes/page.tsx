import { Sheet } from "@/components/sheet";
import { requireAdmin } from "@/lib/access";
import { listChanges } from "@/lib/changes";
import { familyItem, type Item } from "@/lib/find";
import { load, loadChanges } from "@/lib/load";
import { getT } from "@/lib/server-language";
import { familyName } from "@/lib/world";
import { LogList } from "./list";
import { people } from "./people";
import { Tabs } from "./tabs";
import "./changes.css";

// Everything saved to the trees, for the admin only
export default async function Changes() {
  await requireAdmin();
  const [{ graph, accounts }, rows, t] = await Promise.all([load(), loadChanges(), getT()]);
  const family = (id: string) => graph.family(id);
  return (
    <Sheet wide back>
      <h1>{t("What changed")}</h1>
      <Tabs on="changes" />
      <LogList
        entries={listChanges(rows, graph, t)}
        families={rows.families.map((f): Item => (family(f.id) ? familyItem(family(f.id)!, t) : { id: f.id, label: familyName(f, t), note: t("Deleted") })).sort((a, b) => a.label.localeCompare(b.label))}
        accounts={people(accounts, rows.log.map((l) => [l.byId, l.byName]), t)}
      />
    </Sheet>
  );
}
