import { nameOf, type Person } from "@/lib/world";
import { Frame } from "./frame";
import { go, plain } from "./shell";

export type HrefOf = (id: string) => string;

// A small face and name that opens the person
export function Chip({ person, note, hrefOf }: { person: Person; note?: React.ReactNode; hrefOf: HrefOf }) {
  const href = hrefOf(person.id);
  return (
    <div className="chip">
      <a href={href} onClick={(e) => plain(e) && go(href)}>
        <Frame person={person} />
        <b>{nameOf(person)}</b>
      </a>
      {note && <span>{note}</span>}
    </div>
  );
}
