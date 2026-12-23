import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { FamilyFields } from "@/components/family-form";
import { Sheet } from "@/components/sheet";
import { canEditFamily, requireUser } from "@/lib/access";
import { getFamily } from "@/lib/people";
import { deleteFamily, updateFamily } from "../../actions";

export default async function EditFamily({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const family = await getFamily((await params).id);
  if (!family) notFound();
  if (!(await canEditFamily(user, family.id))) redirect(`/family/${family.id}`);
  return (
    <Sheet landscape={family.landscape}>
      <h1>Edit family</h1>
      <ActionForm action={updateFamily.bind(null, family.id)} button="Save">
        <FamilyFields family={family} />
      </ActionForm>
      <div className="links foot">
        <Link href={`/family/${family.id}`}>Cancel</Link>
        <ActionForm action={deleteFamily.bind(null, family.id)} button="Delete family" ask={`Delete the ${family.surname} family?`} quiet />
      </div>
    </Sheet>
  );
}
