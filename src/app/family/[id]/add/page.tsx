import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { Choices, living } from "@/components/fields";
import { Sheet } from "@/components/sheet";
import { canEditFamily, requireUser } from "@/lib/access";
import { getFamily } from "@/lib/people";
import { addFirstPerson } from "../../actions";

export default async function FirstPerson({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const family = await getFamily((await params).id);
  if (!family) notFound();
  if (!(await canEditFamily(user, family.id))) redirect(`/family/${family.id}`);
  return (
    <Sheet landscape={family.landscape}>
      <h1>First person</h1>
      <p>Start with anyone born into the {family.surname} family. You can add their parents and children next.</p>
      <ActionForm action={addFirstPerson.bind(null, family.id)} button="Add person">
        <label>
          Name
          <input name="name" autoComplete="off" required />
        </label>
        <Choices legend="They are a" name="gender" options={[{ value: "male", label: "Man" }, { value: "female", label: "Woman" }]} />
        <Choices legend="They are" name="life" options={living} />
      </ActionForm>
      <Link href={`/family/${family.id}`}>Cancel</Link>
    </Sheet>
  );
}
