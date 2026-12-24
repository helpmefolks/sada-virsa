import { ActionForm } from "@/components/action-form";
import { FamilyFields } from "@/components/family-form";
import { Sheet } from "@/components/sheet";
import { requireAdmin, requireRights } from "@/lib/access";
import { getT } from "@/lib/server-language";
import { createFamily } from "../actions";

export default async function NewFamily() {
  const { graph } = await requireRights();
  await requireAdmin();
  const t = await getT();
  return (
    <Sheet back>
      <h1>{t("Add a family")}</h1>
      <ActionForm action={createFamily} button={t("Add family")} said={t("Family added")}>
        <FamilyFields places={graph.places} admin />
      </ActionForm>
    </Sheet>
  );
}
