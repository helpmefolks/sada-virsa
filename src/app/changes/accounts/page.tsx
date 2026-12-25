import { Sheet } from "@/components/sheet";
import { requireAdmin } from "@/lib/access";
import { listAccess } from "@/lib/changes";
import { load, loadAccessLog } from "@/lib/load";
import { getT } from "@/lib/server-language";
import { LogList } from "../list";
import { people } from "../people";
import { Tabs } from "../tabs";
import "../changes.css";

// Sign-ins, accounts, who can edit, and downloads, for the admin only
export default async function AccessLog() {
  await requireAdmin();
  const [{ accounts }, log, t] = await Promise.all([load(), loadAccessLog(), getT()]);
  return (
    <Sheet wide back>
      <h1>{t("What changed")}</h1>
      <Tabs on="accounts" />
      <LogList entries={listAccess(log, t)} accounts={people(accounts, log.flatMap((l): [string | null, string | null][] => [[l.byId, l.byName], [l.whomId, l.whomName]]), t)} />
    </Sheet>
  );
}
