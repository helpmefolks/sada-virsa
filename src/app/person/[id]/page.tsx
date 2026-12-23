import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { PersonLink } from "@/components/person-link";
import { Sheet } from "@/components/sheet";
import { canEditPerson, requireUser } from "@/lib/access";
import { showDate } from "@/lib/dates";
import { getFamily, getPerson } from "@/lib/people";
import { unlinkParent } from "../actions";

const states = { current: "", divorced: "Divorced", unknown: "Not known if still married" };

export default async function PersonPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const person = await getPerson((await params).id);
  if (!person) notFound();
  const [family, canEdit] = await Promise.all([
    person.homeFamilyId ? getFamily(person.homeFamilyId) : null,
    canEditPerson(user, person.id),
  ]);
  const facts = [
    person.birth && `Born ${showDate(person.birth)}.`,
    person.death ? `Died ${showDate(person.death)}.` : person.lifeStatus === "deceased" && "Has died.",
    person.lifeStatus === "unknown" && "Not known if still living.",
  ].filter(Boolean);
  return (
    <Sheet landscape={family?.landscape ?? "hills"} wide>
      {family ? <Link href={`/family/${family.id}`}>{family.surname} family</Link> : <Link href="/">All families</Link>}
      <h1>{person.name}</h1>
      {person.currentName && <p>Born {person.birthName}</p>}
      {person.nickname && <p>Known as {person.nickname}</p>}
      {facts.length > 0 && <p>{facts.join(" ")}</p>}
      {person.bio && <p className="bio">{person.bio}</p>}

      {person.parents.length > 0 && (
        <section>
          <h2>Parents</h2>
          <ul className="people">
            {person.parents.map((p) => (
              <li key={p.id}>
                <PersonLink person={p} />
                {canEdit && (
                  <ActionForm
                    action={unlinkParent.bind(null, person.id, p.id)}
                    button="Not their parent"
                    ask={`Remove ${p.name} as a parent of ${person.name}? Both people stay on the site.`}
                    quiet
                  />
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      {person.marriages.length > 0 && (
        <section>
          <h2>{person.marriages.length > 1 ? "Marriages" : "Married to"}</h2>
          <ul className="people">
            {person.marriages.map((m) => {
              const note = [m.date && `Married ${showDate(m.date)}`, states[m.status]].filter(Boolean).join(", ");
              return (
                <li key={m.id}>
                  {m.partner ? <PersonLink person={m.partner} note={note} /> : <span>Name not known</span>}
                  {canEdit && <Link href={`/marriage/${m.id}`}>Edit marriage</Link>}
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {person.children.length > 0 && (
        <section>
          <h2>Children</h2>
          <ul className="people">
            {person.children.map((p) => (
              <li key={p.id}>
                <PersonLink person={p} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {canEdit && (
        <nav className="links foot">
          <Link href={`/person/${person.id}/add`} className="button">Add a relative</Link>
          <Link href={`/person/${person.id}/edit`}>Edit {person.name}</Link>
        </nav>
      )}
    </Sheet>
  );
}
