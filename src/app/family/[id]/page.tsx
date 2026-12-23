import { eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PersonLink } from "@/components/person-link";
import { Sheet } from "@/components/sheet";
import { person } from "@/db/schema";
import { canEditFamily, requireUser } from "@/lib/access";
import { findPeople, getFamily } from "@/lib/people";

export default async function Family({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const family = await getFamily((await params).id);
  if (!family) notFound();
  const [people, canEdit] = await Promise.all([findPeople(eq(person.homeFamilyId, family.id)), canEditFamily(user, family.id)]);
  return (
    <Sheet landscape={family.landscape} wide>
      <Link href="/">All families</Link>
      <h1>{family.surname}</h1>
      {family.origin && <p>{family.origin}</p>}
      {people.length ? (
        <ul className="people">
          {people.map((p) => (
            <li key={p.id}>
              <PersonLink person={p} />
            </li>
          ))}
        </ul>
      ) : (
        <p>Nobody has been added yet.</p>
      )}
      {canEdit && (
        <nav className="links foot">
          {!people.length && <Link href={`/family/${family.id}/add`} className="button">Add the first person</Link>}
          <Link href={`/family/${family.id}/edit`}>Edit family</Link>
        </nav>
      )}
    </Sheet>
  );
}
