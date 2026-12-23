import { ne } from "drizzle-orm";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Sheet } from "@/components/sheet";
import { person as people } from "@/db/schema";
import { canEditPerson, requireUser } from "@/lib/access";
import { lifespan } from "@/lib/dates";
import { findPeople, getFamilies, getPerson, withOneParent } from "@/lib/people";
import { addRelative } from "../../actions";
import { RelativeForm } from "./form";

export default async function AddRelative({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const person = await getPerson((await params).id);
  if (!person) notFound();
  if (!(await canEditPerson(user, person.id))) redirect(`/person/${person.id}`);
  const [families, everyone, children, siblings] = await Promise.all([
    getFamilies(),
    findPeople(ne(people.id, person.id)),
    withOneParent([person.id]),
    person.parents.length === 1 ? withOneParent([person.parents[0].id], person.id) : [],
  ]);
  const brief = (p: { id: string; name: string }) => ({ id: p.id, name: p.name });
  return (
    <Sheet landscape={families.find((f) => f.id === person.homeFamilyId)?.landscape ?? "hills"}>
      <h1>Add a relative</h1>
      <RelativeForm
        action={addRelative.bind(null, person.id)}
        name={person.name}
        gender={person.gender}
        parents={person.parents.map((p) => p.gender)}
        partners={person.marriages.flatMap((m) => (m.partner ? [brief(m.partner)] : []))}
        siblings={siblings.map(brief)}
        childrenWithOneParent={children.map(brief)}
        families={families.map((f) => ({ id: f.id, name: f.surname }))}
        everyone={everyone.map((p) => ({ ...brief(p), gender: p.gender, about: [p.familyName, lifespan(p)].filter(Boolean).join(", ") }))}
      />
      <Link href={`/person/${person.id}`}>Cancel</Link>
    </Sheet>
  );
}
