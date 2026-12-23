import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { Choices, DateFields, living } from "@/components/fields";
import { Sheet } from "@/components/sheet";
import { canAddTo, canEditPerson, requireUser } from "@/lib/access";
import { getFamilies, getPerson } from "@/lib/people";
import { deletePerson, updatePerson } from "../../actions";

export default async function EditPerson({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const person = await getPerson((await params).id);
  if (!person) notFound();
  if (!(await canEditPerson(user, person.id))) redirect(`/person/${person.id}`);
  const all = await getFamilies();
  const open = await Promise.all(all.map((f) => f.id === person.homeFamilyId || canAddTo(user, f.id)));
  const families = all.filter((_, i) => open[i]);
  return (
    <Sheet landscape={all.find((f) => f.id === person.homeFamilyId)?.landscape ?? "hills"}>
      <h1>Edit {person.name}</h1>
      <ActionForm action={updatePerson.bind(null, person.id)} button="Save">
        <label>
          Name at birth
          <input name="name" defaultValue={person.birthName} autoComplete="off" required />
        </label>
        <label>
          Name now
          <input name="currentName" defaultValue={person.currentName ?? ""} autoComplete="off" />
          <small>Only if it changed, such as after marriage</small>
        </label>
        <label>
          Nickname
          <input name="nickname" defaultValue={person.nickname ?? ""} autoComplete="off" />
        </label>
        <Choices legend="Life" name="life" value={person.lifeStatus} options={[...living, { value: "unknown", label: "Not known" }]} />
        <DateFields legend="Born" name="birth" value={person.birth} />
        <DateFields legend="Died" name="death" value={person.death} />
        <label>
          Gender
          <select name="gender" defaultValue={person.gender ?? ""}>
            <option value="">Not recorded</option>
            <option value="male">Man</option>
            <option value="female">Woman</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label>
          Family they were born into
          <select name="family" defaultValue={person.homeFamilyId ?? ""}>
            <option value="">Not known</option>
            {families.map((f) => (
              <option key={f.id} value={f.id}>{f.surname}</option>
            ))}
          </select>
        </label>
        <label>
          Order among brothers and sisters
          <input name="order" inputMode="numeric" maxLength={2} defaultValue={person.birthOrder ?? ""} />
          <small>Only needed when birth years are missing. 1 is the eldest.</small>
        </label>
        <label>
          About them
          <textarea name="bio" rows={4} defaultValue={person.bio ?? ""} />
        </label>
      </ActionForm>
      <div className="links foot">
        <Link href={`/person/${person.id}`}>Cancel</Link>
        <ActionForm action={deletePerson.bind(null, person.id)} button="Delete person" ask={`Delete ${person.name} from the tree?`} quiet />
      </div>
    </Sheet>
  );
}
