import Link from "next/link";
import { lifespan } from "@/lib/dates";
import type { Person } from "@/lib/people";

export function PersonLink({ person, note }: { person: Person; note?: string }) {
  const life = [note, lifespan(person)].filter(Boolean).join(", ");
  return (
    <Link href={`/person/${person.id}`} className={`person ${person.gender ?? ""}`}>
      <b>{person.name}</b>
      {life && <span>{life}</span>}
    </Link>
  );
}
