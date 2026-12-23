import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { FamilyFields } from "@/components/family-form";
import { Sheet } from "@/components/sheet";
import { requireAdmin, requireRights } from "@/lib/access";
import { createFamily } from "../actions";

export default async function NewFamily() {
  await requireAdmin();
  const { graph } = await requireRights();
  return (
    <Sheet>
      <h1>Add a family</h1>
      <ActionForm action={createFamily} button="Add family">
        <FamilyFields places={graph.places} admin />
      </ActionForm>
      <Link href="/">Cancel</Link>
    </Sheet>
  );
}
