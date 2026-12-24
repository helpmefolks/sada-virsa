import { nameOf, type Person } from "@/lib/world";
import type { HrefOf } from "./chip";
import { Frame } from "./frame";
import { go, plain } from "./shell";

// A few people under one heading, each with their picture above their name
export function Folk({ title, people, hrefOf }: { title: string; people: { person: Person; note?: React.ReactNode }[]; hrefOf: HrefOf }) {
  if (!people.length) return null;
  return (
    <section className="folk">
      <h4>{title}</h4>
      <ul>
        {people.map(({ person, note }) => (
          <li key={person.id}>
            <a href={hrefOf(person.id)} onClick={(e) => plain(e) && go(hrefOf(person.id))}>
              <Frame person={person} />
              <b>{nameOf(person)}</b>
            </a>
            {note && <span>{note}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
