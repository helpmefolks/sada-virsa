import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { FamilyFields } from "@/components/family-form";
import { Sheet } from "@/components/sheet";
import { requireAdmin } from "@/lib/access";
import { createFamily } from "../actions";

export default async function NewFamily() {
  await requireAdmin();
  return (
    <Sheet>
      <h1>Add a family</h1>
      <ActionForm action={createFamily} button="Add family">
        <FamilyFields />
      </ActionForm>
      <Link href="/">Cancel</Link>
    </Sheet>
  );
}
