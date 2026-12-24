import { memo } from "react";
import type { Person } from "@/lib/world";
import { Face } from "./face";
import "./frame.css";

// Men in a window with a softly curved top, women in an oval, and a plain frame when gender is not recorded
export const shapes = {
  male: "M7 86V21C7 8 20 3 42 3S77 8 77 21V86Q77 92 71 92H13Q7 92 7 86Z",
  female: "M42 3C63 3 77 23 77 47S63 92 42 92 7 71 7 47 21 3 42 3Z",
  none: "M20 5H64Q76 5 76 17V79Q76 91 64 91H20Q8 91 8 79V17Q8 5 20 5Z",
};

// Needed once on every page with frames
export const FrameDefs = () => (
  <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
    <defs>
      <linearGradient id="gm" x2=".5" y2="1">
        <stop stopColor="#7cc0f2" />
        <stop offset="1" stopColor="#1f66ad" />
      </linearGradient>
      <linearGradient id="gf" x2=".5" y2="1">
        <stop stopColor="#ff9dc0" />
        <stop offset="1" stopColor="#d02f73" />
      </linearGradient>
      {Object.entries(shapes).map(([kind, d]) => (
        <clipPath key={kind} id={`in-${kind}`}><path d={d} /></clipPath>
      ))}
    </defs>
  </svg>
);

// Drawn again only when the person changes, not each time the tree around it moves
export const Frame = memo(function Frame({ person }: { person: Person }) {
  const kind = person.gender === "male" || person.gender === "female" ? person.gender : "none";
  return (
    <svg className={`frame ${kind}${person.lifeStatus === "deceased" ? " gone" : ""}`} viewBox="2 1.500 80 89.600" data-whole={person.photo ?? undefined} aria-hidden="true">
      <path className="edge" d={shapes[kind]} />
      <path className="mount" d={shapes[kind]} />
      <path className="pane" d={shapes[kind]} />
      <g className="pic" clipPath={`url(#in-${kind})`}>
        {person.photo ? <image href={person.photo} x="7" y="3" width="70" height="89" preserveAspectRatio="xMidYMin slice" /> : <Face person={person} />}
      </g>
      {person.lifeStatus === "deceased" && <path className="veil" d={shapes[kind]} />}
    </svg>
  );
});

// A marigold, for a wedding. Plain for a couple who are no longer together.
const petals = Array.from({ length: 12 }, (_, i) => {
  const [x, y] = [Math.cos((i * Math.PI) / 6) * 15, Math.sin((i * Math.PI) / 6) * 15].map((v) => v.toFixed(1));
  return `M${x} ${y}m-5.500 0a5.500 5.500 0 1 0 11 0a5.500 5.500 0 1 0 -11 0`;
}).join("");
export const Bloom = ({ plain }: { plain: boolean }) => (
  <svg className={plain ? "bloom plain" : "bloom"} viewBox="-22 -22 44 44" aria-hidden="true">
    <path d={petals} />
    <circle r="15" />
  </svg>
);

export function Rings({ apart }: { apart?: boolean }) {
  const [a, b, r] = apart ? [8.5, 25.5, 6.5] : [12.5, 21.5, 8];
  return (
    <svg className="rings" viewBox="0 0 34 22" aria-hidden="true">
      <circle cx={a} cy="11" r={r} />
      <circle cx={b} cy="11" r={r} />
    </svg>
  );
}
