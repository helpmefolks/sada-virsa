import { nameOf, type Person } from "@/lib/world";

// Men in an arched window, women in an oval, and a plain frame when gender is not recorded
export const shapes = {
  male: "M8 91V42C8 25 21 21 31 15C37 11 40 8 42 2C44 8 47 11 53 15C63 21 76 25 76 42V91Z",
  female: "M42 3C63 3 77 23 77 47S63 92 42 92 7 71 7 47 21 3 42 3Z",
  none: "M20 5H64Q76 5 76 17V79Q76 91 64 91H20Q8 91 8 79V17Q8 5 20 5Z",
};

export function Frame({ person }: { person: Person }) {
  const kind = person.gender === "male" || person.gender === "female" ? person.gender : "none";
  return (
    <svg className={`frame ${kind}${person.lifeStatus === "deceased" ? " gone" : ""}`} viewBox="0 0 84 94" aria-hidden="true">
      <path className="mount" d={shapes[kind]} />
      <path className="edge" d={shapes[kind]} />
      <path className="pane" d={shapes[kind]} />
      {person.photo ? (
        <image href={person.photo} width="84" height="94" preserveAspectRatio="xMidYMin slice" clipPath={`url(#in-${kind})`} />
      ) : (
        <text x="42" y="65" textAnchor="middle">{[...nameOf(person)][0]?.toUpperCase()}</text>
      )}
    </svg>
  );
}

export function Rings({ apart }: { apart?: boolean }) {
  const [a, b, r] = apart ? [8.5, 25.5, 6.5] : [12.5, 21.5, 8];
  return (
    <svg className="rings" viewBox="0 0 34 22" aria-hidden="true">
      <circle cx={a} cy="11" r={r} />
      <circle cx={b} cy="11" r={r} />
    </svg>
  );
}
