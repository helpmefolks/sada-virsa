import { inArray } from "drizzle-orm";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { Choices, DateFields } from "@/components/fields";
import { Sheet } from "@/components/sheet";
import { person } from "@/db/schema";
import { canEditMarriage, requireUser } from "@/lib/access";
import { findPeople, getFamily, getMarriage } from "@/lib/people";
import { deleteMarriage, updateMarriage } from "../actions";

export default async function Marriage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const marriage = await getMarriage((await params).id);
  if (!marriage) notFound();
  const back = `/person/${marriage.partner1Id}`;
  if (!(await canEditMarriage(user, marriage))) redirect(back);
  const pair = await findPeople(inArray(person.id, [marriage.partner1Id, ...(marriage.partner2Id ? [marriage.partner2Id] : [])]));
  const familyId = pair.find((p) => p.id === marriage.partner1Id)?.homeFamilyId;
  const family = familyId ? await getFamily(familyId) : null;
  return (
    <Sheet landscape={family?.landscape ?? "hills"}>
      <h1>{pair.map((p) => p.name).join(" and ")}</h1>
      <ActionForm action={updateMarriage.bind(null, marriage.id)} button="Save">
        <DateFields legend="Married" name="date" value={marriage.date} />
        <Choices
          legend="They are"
          name="status"
          value={marriage.status}
          options={[
            { value: "current", label: "Married" },
            { value: "divorced", label: "Divorced" },
            { value: "unknown", label: "Not known" },
          ]}
        />
        <small>Keep “Married” if one of them has died.</small>
      </ActionForm>
      <div className="links foot">
        <Link href={back}>Cancel</Link>
        <ActionForm
          action={deleteMarriage.bind(null, marriage.id)}
          button="Delete marriage"
          ask="Delete this marriage? Both people stay on the site."
          quiet
        />
      </div>
    </Sheet>
  );
}
