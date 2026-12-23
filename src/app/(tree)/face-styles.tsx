// The drawings behind face.tsx. The first six of each are given out at random, so nothing in them says what someone
// believes or whether they are married, such as a veil or sindoor. The ones after that, the turbans, only appear when chosen.
// A choice is kept as its number, so number 7 as a boy, a man and an old man should look like the same person.
import type { ReactNode } from "react";

type Look = { skin: string; hair: string; cloth: string };
type Parts = Look & { behind?: ReactNode; wear?: ReactNode; front?: ReactNode; mouth?: string; children?: ReactNode };

/* ---------- Grown-ups ---------- */
// Hair behind, shoulders, clothes, head, hair in front, eyes and mouth, then anything over the face
const Adult = ({ skin, cloth, behind, wear, front, mouth = "#5a2c22", children }: Parts) => (
  <>
    {behind}
    <path d="M5 50c0-11 8-15 19-15s19 4 19 15z" fill={cloth} />
    {wear}
    <g fill={skin}>
      <path d="M20.5 28h7v7a3.5 3.5 0 0 1-7 0z" />
      <ellipse cx="24" cy="22" rx="8.7" ry="10.3" />
    </g>
    {front}
    <g fill="#2a1c18">
      <circle cx="20.6" cy="22" r="1" />
      <circle cx="27.4" cy="22" r="1" />
    </g>
    <path d="M21 27.6q3 2.2 6 0" fill="none" stroke={mouth} strokeLinecap="round" />
    {children}
  </>
);
// Lines of age beside the eyes and mouth, under any hair
const Old = ({ front, ...parts }: Parts) => (
  <Adult
    {...parts}
    front={
      <>
        <path d="M18.8 25.6q-.7 1.6.1 3M29.2 25.6q.7 1.6-.1 3M20.8 15.9h6.4M21.6 17.5h4.8" fill="none" stroke="#3a1d10" strokeOpacity=".32" strokeWidth=".6" strokeLinecap="round" />
        {front}
      </>
    }
  />
);

const Glasses = () => (
  <g fill="#fff" fillOpacity=".18" stroke="#3a3434" strokeWidth=".8">
    <circle cx="20.3" cy="22.2" r="2.9" />
    <circle cx="27.7" cy="22.2" r="2.9" />
    <path d="M23.2 22h1.6M17.4 21.6l-1.9-.6M30.6 21.6l1.9-.6" />
  </g>
);
const Earrings = () => (
  <g fill="#e2b03c">
    <circle cx="15.4" cy="26.4" r="1.1" />
    <circle cx="32.6" cy="26.4" r="1.1" />
  </g>
);
const Moustache = ({ hair }: { hair: string }) => <path d="M18.8 27.3c1.5-2.3 4-2.3 5.2-1.2 1.2-1.1 3.7-1.1 5.2 1.2-2 .9-4 .7-5.2-.2-1.2.9-3.2 1.1-5.2.2z" fill={hair} />;
const Beard = ({ hair, faint }: { hair: string; faint?: boolean }) => (
  <path d="M15.3 21.5c.4 2.8 1.1 4.3 2.4 4.5 1.5-1.2 3.9-1.5 6.3-1.5s4.8.3 6.3 1.5c1.3-.2 2-1.7 2.4-4.5.8 8.4-3.3 13-8.7 13s-9.5-4.6-8.7-13z" fill={hair} fillOpacity={faint ? 0.32 : 1} />
);
const Curls = ({ hair, at, r }: { hair: string; at: number[][]; r: number }) => (
  <g fill={hair}>
    {at.map(([x, y]) => (
      <circle key={`${x} ${y}`} cx={x} cy={y} r={r} />
    ))}
  </g>
);
// A plait over one shoulder
const Plait = ({ hair, tie }: { hair: string; tie: string }) => (
  <>
    <g fill={hair}>
      <ellipse cx="33" cy="30.5" rx="3" ry="3.4" />
      <ellipse cx="33.9" cy="35" rx="2.8" ry="3" />
      <ellipse cx="34" cy="39.2" rx="2.5" ry="2.7" />
    </g>
    <path d="M32 42h3.8" stroke={tie} strokeWidth="1.6" strokeLinecap="round" />
    <path d="M32.3 42.8h3.2l.6 4h-4.4z" fill={hair} />
  </>
);

// Tied to a point above the forehead, with a strip of the cloth beneath showing, or wound round
const Turban = ({ colour, under, round }: { colour: string; under: string; round?: boolean }) => (
  <>
    <path d="M16.6 19.6L24 12l7.4 7.6Q24 14.6 16.6 19.6z" fill={under} />
    <path d={round ? "M14.3 20.6C10.6 17.6 10 10.6 14.4 6.8 19 3 29 3 33.6 6.8 38 10.6 37.4 17.6 33.7 20.6 28.5 15.6 19.5 15.6 14.3 20.6z" : "M14.4 21.4C10.6 17.4 10.4 10 15.6 6 20 2.8 28 2.8 32.4 6 37.6 10 37.4 17.4 33.6 21.4 32 17.8 28.2 15 24 13 19.8 15 16 17.8 14.4 21.4z"} fill={colour} />
    <path
      d={round ? "M12.2 16C18 10.6 30 10.6 35.8 16M12 12.2C18.5 7 29.5 7 36 12.2M14.8 7.8C20 4.6 28 4.6 33.2 7.8" : "M24 13C19.6 12.2 14.8 14 12.4 17.4M23.4 10.6C19.4 9 14.6 10 11.9 13.4M23.4 8C20 6 16.4 6.6 13.6 9.2M24 13C28.4 12.2 33.2 14 35.6 17.4M24.6 10.6C28.6 9 33.4 10 36.1 13.4M24.6 8C28 6 31.6 6.6 34.4 9.2M24 13V8"}
      fill="none"
      stroke="#1c1418"
      strokeOpacity=".28"
      strokeWidth=".8"
      strokeLinecap="round"
    />
  </>
);
const LongBeard = ({ hair }: { hair: string }) => <path d="M15.3 21.5c.4 2.8 1.1 4.3 2.4 4.5 1.5-1.2 3.9-1.5 6.3-1.5s4.8.3 6.3 1.5c1.3-.2 2-1.7 2.4-4.5 1.2 9-2.2 18.5-8.7 18.5s-9.9-9.5-8.7-18.5z" fill={hair} />;

/* Clothes */
const Collar = ({ skin }: { skin: string }) => <path d="M20 35l4 6 4-6z" fill={skin} />;
const Shirt = ({ skin }: { skin: string }) => (
  <>
    <Collar skin={skin} />
    <path d="M19.6 34.6l4.4 6.4-4.6 2.6-2.4-7.8zM28.4 34.6L24 41l4.6 2.6 2.4-7.8z" fill="#fff" fillOpacity=".45" />
  </>
);
const Kurta = () => (
  <>
    <path d="M19.3 35.3q4.7 5 9.4 0M24 38v12" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="1.2" />
    <g fill="#fff" fillOpacity=".75">
      <circle cx="24" cy="41" r=".7" />
      <circle cx="24" cy="44.5" r=".7" />
    </g>
  </>
);
const Drape = () => <path d="M15 36l20 14H9z" fill="#fff" fillOpacity=".35" />;
const Shawl = () => <path d="M17.5 35.3L24 44l6.5-8.7C39 37 43 41 43 50H31l-7-6-7 6H5c0-9 4-13 12.5-14.7z" fill="#fff" fillOpacity=".38" />;

/* Hair in front */
const parted = "M14.8 22c0-9 5-11.5 9.2-11.5s9.2 2.5 9.2 11.5c-2-5-5.5-7-9.2-8.5-3.7 1.5-7.2 3.5-9.2 8.5z";
const swept = "M14.7 22.5c-.5-9 4.6-12.3 9.3-12.3s9.8 3.3 9.3 12.3c-1-4.7-3-7.5-5.5-9-3 3-8.3 4.2-10.5 5-1.1.9-2 2.2-2.6 4z";
const fringe = "M14.6 22.5c-.6-9 4.4-12.5 9.4-12.5s10 3.5 9.4 12.5c-.8-2.6-1.5-4-2.6-5-4.3.9-9.3.9-13.6 0-1.1 1-1.8 2.4-2.6 5z";
const short = "M14.6 21c-.6-9 4.4-12 9.4-12s10 3 9.4 12c-1-4-2.4-5.5-4-6-3.5 1-7.5 1-10.8 0-1.6.5-3 2-4 6z";
const cropped = "M15 20c-.4-7.5 4-10.2 9-10.2s9.4 2.7 9 10.2c-.8-2.6-1.7-4.3-3-5-3.8-1.1-8.2-1.1-12 0-1.3.7-2.2 2.4-3 5z";
const quiff = "M15 21c-1.3-7 .8-10.5 4.3-11.6C21.5 6.7 28.8 5.9 32 9c2.2 2.2 2 7.5 1 12-.6-2.6-1.3-4.4-2.5-5.5-4.5.9-9.5.4-13-1.5-1.3 1.7-2 4-2.5 7z";
const sides = "M15.7 25.5c-2.8-3.5-2.3-9.8 1.7-12.7-.5 3.2-1 6-.7 9.2zM32.3 25.5c2.8-3.5 2.3-9.8-1.7-12.7.5 3.2 1 6 .7 9.2z";
const long = "M12 38V21a12 13 0 0 1 24 0v17z";
const bob = "M13 30.5V21a11 12 0 0 1 22 0v9.5q-3.5 2.5-7 1h-8q-3.5 1.5-7-1z";
const close = "M13.7 26V21a10.3 11.8 0 0 1 20.6 0v5z";

const navy = { colour: "#2b4a86", under: "#e08a2e" };
const saffron = { colour: "#e8962e", under: "#2b4a86" };
const maroon = { colour: "#8c2f45", under: "#f2e6d2" };
const green = { colour: "#3f7d6c", under: "#f0c25a" };

const men = [
  (l: Look) => <Adult {...l} wear={<Collar skin={l.skin} />} front={<path d={short} fill={l.hair} />} />,
  (l: Look) => (
    <Adult {...l} wear={<Kurta />} front={<path d={short} fill={l.hair} />}>
      <Moustache hair={l.hair} />
    </Adult>
  ),
  (l: Look) => <Adult {...l} wear={<Kurta />} mouth="#d08f80" front={<><path d={cropped} fill={l.hair} /><Beard hair={l.hair} /></>} />,
  (l: Look) => (
    <Adult {...l} wear={<Shirt skin={l.skin} />} front={<path d={quiff} fill={l.hair} />}>
      <Glasses />
    </Adult>
  ),
  (l: Look) => (
    <Adult {...l} wear={<Collar skin={l.skin} />} front={<><path d="M16 17.5q8-4.5 16 0V11H16z" fill={l.hair} /><Curls hair={l.hair} r={3.3} at={[[15.9, 17.5], [17, 13], [21, 10], [25.5, 9.5], [30, 11.8], [32.1, 16.5]]} /></>} />
  ),
  (l: Look) => <Adult {...l} wear={<Shirt skin={l.skin} />} front={<><path d={swept} fill={l.hair} /><Beard hair={l.hair} faint /></>} />,
  (l: Look) => (
    <Adult {...l} wear={<Shirt skin={l.skin} />} mouth="#d08f80" front={<><Beard hair={l.hair} /><Turban {...navy} /></>}>
      <Moustache hair={l.hair} />
    </Adult>
  ),
  (l: Look) => (
    <Adult {...l} wear={<Kurta />} front={<><Beard hair={l.hair} faint /><Turban {...saffron} /></>}>
      <Moustache hair={l.hair} />
    </Adult>
  ),
  (l: Look) => (
    <Adult {...l} wear={<Kurta />} mouth="#d08f80" front={<><LongBeard hair={l.hair} /><Turban {...maroon} round /></>}>
      <Moustache hair={l.hair} />
    </Adult>
  ),
  (l: Look) => (
    <Adult {...l} wear={<Collar skin={l.skin} />} mouth="#d08f80" front={<><Beard hair={l.hair} /><Turban {...green} /></>}>
      <Moustache hair={l.hair} />
      <Glasses />
    </Adult>
  ),
];

const women = [
  (l: Look) => <Adult {...l} behind={<path d={long} fill={l.hair} />} wear={<Drape />} front={<path d={parted} fill={l.hair} />} />,
  (l: Look) => (
    <Adult {...l} behind={<><circle cx="24" cy="8.4" r="4.6" fill={l.hair} /><path d={close} fill={l.hair} /></>} wear={<Collar skin={l.skin} />} front={<path d={parted} fill={l.hair} />}>
      <Earrings />
    </Adult>
  ),
  (l: Look) => (
    <Adult {...l} behind={<path d={close} fill={l.hair} />} wear={<Drape />} front={<path d={swept} fill={l.hair} />}>
      <Plait hair={l.hair} tie="#e2b03c" />
    </Adult>
  ),
  (l: Look) => (
    <Adult {...l} behind={<path d={bob} fill={l.hair} />} wear={<Shirt skin={l.skin} />} front={<path d={fringe} fill={l.hair} />}>
      <Glasses />
    </Adult>
  ),
  (l: Look) => (
    <Adult {...l} behind={<><path d={close} fill={l.hair} /><Curls hair={l.hair} r={4} at={[[14, 17], [16, 12], [20.5, 9], [27.5, 9], [32, 12], [34, 17], [12.8, 22.5], [35.2, 22.5], [12.8, 28.5], [35.2, 28.5], [14.5, 33.5], [33.5, 33.5]]} /></>} wear={<Collar skin={l.skin} />} front={<path d={parted} fill={l.hair} />} />
  ),
  (l: Look) => (
    <Adult {...l} behind={<><circle cx="34.5" cy="29.5" r="4.4" fill={l.hair} /><path d={close} fill={l.hair} /></>} wear={<Shawl />} front={<path d={swept} fill={l.hair} />}>
      <Earrings />
    </Adult>
  ),
];

const oldMen = [
  (l: Look) => (
    <Old {...l} wear={<Collar skin={l.skin} />} front={<path d={sides} fill={l.hair} />}>
      <Moustache hair={l.hair} />
      <Glasses />
    </Old>
  ),
  (l: Look) => (
    <Old {...l} wear={<Kurta />} front={<path d={short} fill={l.hair} />}>
      <Moustache hair={l.hair} />
    </Old>
  ),
  (l: Look) => <Old {...l} wear={<Shawl />} mouth="#a5604f" front={<><path d={cropped} fill={l.hair} /><Beard hair={l.hair} /></>} />,
  (l: Look) => (
    <Old {...l} wear={<Shirt skin={l.skin} />} front={<path d={sides} fill={l.hair} />}>
      <path d="M18.7 19.2q1.7-1.2 3.5-.3M29.3 19.2q-1.7-1.2-3.5-.3" fill="none" stroke={l.hair} strokeWidth="1.3" strokeLinecap="round" />
    </Old>
  ),
  (l: Look) => (
    <Old {...l} wear={<Kurta />} mouth="#a5604f" front={<><path d={quiff} fill={l.hair} /><Beard hair={l.hair} /></>}>
      <Glasses />
    </Old>
  ),
  // A flat cap
  (l: Look) => (
    <Old {...l} wear={<Shirt skin={l.skin} />} front={<path d={sides} fill={l.hair} />}>
      <path d="M13.8 17.5c-.6-6.5 4.2-9.7 10.2-9.7s11.4 3 11 9.2c-6.5-2.2-14.7-2-21.2.5z" fill="#6f5a4a" />
      <path d="M13.8 17.5c6.5-2.5 14.7-2.7 21.2-.5l.9 2c-7-2-15.3-2-22.7.4z" fill="#54433a" />
      <Moustache hair={l.hair} />
    </Old>
  ),
  (l: Look) => (
    <Old {...l} wear={<Shirt skin={l.skin} />} mouth="#a5604f" front={<><Beard hair={l.hair} /><Turban {...navy} /></>}>
      <Moustache hair={l.hair} />
    </Old>
  ),
  (l: Look) => (
    <Old {...l} wear={<Kurta />} mouth="#a5604f" front={<><Beard hair={l.hair} /><Turban {...saffron} /></>}>
      <Moustache hair={l.hair} />
      <Glasses />
    </Old>
  ),
  (l: Look) => (
    <Old {...l} wear={<Shawl />} mouth="#a5604f" front={<><LongBeard hair={l.hair} /><Turban {...maroon} round /></>}>
      <Moustache hair={l.hair} />
    </Old>
  ),
  (l: Look) => (
    <Old {...l} wear={<Kurta />} mouth="#a5604f" front={<><LongBeard hair={l.hair} /><Turban {...green} /></>}>
      <Moustache hair={l.hair} />
      <Glasses />
    </Old>
  ),
];

const oldWomen = [
  (l: Look) => (
    <Old {...l} behind={<><circle cx="24" cy="8.6" r="4.6" fill={l.hair} /><path d={close} fill={l.hair} /></>} wear={<Drape />} front={<path d={parted} fill={l.hair} />}>
      <Glasses />
    </Old>
  ),
  (l: Look) => (
    <Old {...l} behind={<path d={close} fill={l.hair} />} wear={<Drape />} front={<path d={parted} fill={l.hair} />}>
      <Plait hair={l.hair} tie="#b8483f" />
    </Old>
  ),
  (l: Look) => (
    <Old {...l} behind={<Curls hair={l.hair} r={3.6} at={[[14.5, 18], [14.2, 23], [33.5, 18], [33.8, 23]]} />} wear={<Collar skin={l.skin} />} front={<><path d="M16.5 16q7.5-3.5 15 0v-5h-15z" fill={l.hair} /><Curls hair={l.hair} r={3.3} at={[[16.5, 14.5], [19.5, 11], [24, 9.6], [28.5, 11], [31.5, 14.5]]} /></>}>
      <Earrings />
    </Old>
  ),
  (l: Look) => (
    <Old {...l} behind={<><circle cx="34.5" cy="29.5" r="4.4" fill={l.hair} /><path d={close} fill={l.hair} /></>} wear={<Shawl />} front={<path d={swept} fill={l.hair} />}>
      <Earrings />
    </Old>
  ),
  (l: Look) => (
    <Old {...l} behind={<path d={bob} fill={l.hair} />} wear={<Shirt skin={l.skin} />} front={<path d={swept} fill={l.hair} />}>
      <Glasses />
    </Old>
  ),
  (l: Look) => <Old {...l} behind={<path d={long} fill={l.hair} />} wear={<Shawl />} front={<path d={parted} fill={l.hair} />} />,
];

/* ---------- Children: smaller and rounder, with bigger eyes ---------- */
const Child = ({ skin, cloth, behind, wear, front, children }: Parts) => (
  <>
    {behind}
    <path d="M10.5 50c0-8.5 6-11.5 13.5-11.5s13.5 3 13.5 11.5z" fill={cloth} />
    {wear}
    <g fill={skin}>
      <path d="M21.2 32h5.6v7a2.8 2.8 0 0 1-5.6 0z" />
      <circle cx="14.9" cy="27" r="1.7" />
      <circle cx="33.1" cy="27" r="1.7" />
      <ellipse cx="24" cy="26" rx="9.2" ry="9" />
    </g>
    <g fill="#2a1c18">
      <circle cx="20.3" cy="27" r="1.35" />
      <circle cx="27.7" cy="27" r="1.35" />
    </g>
    <g fill="#c8503c" fillOpacity=".3">
      <circle cx="18" cy="30" r="1.6" />
      <circle cx="30" cy="30" r="1.6" />
    </g>
    <path d="M21.3 30.6q2.7 2.6 5.4 0" fill="none" stroke="#5a2c22" strokeLinecap="round" />
    {front}
    {children}
  </>
);
const Straps = () => <path d="M18.3 39v11M29.7 39v11M18.3 46h11.4" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="1.8" />;
const RoundGlasses = () => (
  <g fill="#fff" fillOpacity=".18" stroke="#3a3434" strokeWidth=".8">
    <circle cx="20.2" cy="27" r="3.1" />
    <circle cx="27.8" cy="27" r="3.1" />
    <path d="M23.3 26.8h1.4M17.1 26.5l-2-.5M30.9 26.5l2-.5" />
  </g>
);

const tousled = "M14.5 25.5c-1.2-8 3-12.3 7.7-12.3l1.5-1.7.7 1.6 2.4-1-.2 1.6c4.5.8 8 4.8 6.9 11.8-.8-2.5-1.8-4-3-4.7-2.5 1-4 .2-5.5-.9-2.5 1.7-5.2 1.9-7.7 1.3-1.3.9-2.3 2.2-2.8 4.3z";
const bowl = "M13.9 27.5c-1.5-9.3 3.6-13.8 10.1-13.8s11.6 4.5 10.1 13.8c-.7 0-1.2-.4-1.4-1.4l-.6-3.4c-5 .9-11.2.9-16.2 0l-.6 3.4c-.2 1-.7 1.4-1.4 1.4z";
const crew = "M14.7 24.5c-.8-7 3.5-10.3 9.3-10.3s10.1 3.3 9.3 10.3c-.8-2.6-1.7-4.2-3-4.9-4-.9-8.6-.9-12.6 0-1.3.7-2.2 2.3-3 4.9z";
const neat = "M14.5 25.5c-1-8 3.2-11.9 8.9-12.1 6.5-.2 11 3.9 10.1 12.1-.7-2.6-1.5-4.3-2.7-5.3-4.3.6-8.6-.3-11.8-2.3-2 1.7-3.7 4-4.5 7.6z";
const spikes = "M14.5 25c-.8-3.5-.6-6 .3-8l-1.2-2.2 3 .1.2-2.9 2.7 1.5 1.5-2.9 2.5 2.2 2.5-2.5 1.3 2.9 3-1.3.1 3 2.8.4-1.2 2.4c1 2 1.2 4.3.5 7.3-.8-2.6-1.8-4.3-3-5.1-4 .9-8 .9-12 0-1.2.8-2.2 2.5-3 5.1z";
const girlParted = "M14.5 26c0-8.5 4.5-11.8 9.5-11.8s9.5 3.3 9.5 11.8c-1.3-4.5-4.5-6.8-9.5-8.3-5 1.5-8.2 3.8-9.5 8.3z";
const cap = "M13.5 28V25a10.5 11 0 0 1 21 0v3z";
const Ribbons = ({ at, r = 1.9 }: { at: number[][]; r?: number }) => <Curls hair="#d8433f" at={at} r={r} />;

// A boy's head cloth, with the knot of hair on top
const Patka = ({ colour, under }: { colour: string; under: string }) => (
  <>
    <circle cx="24" cy="12.4" r="4.1" fill={colour} />
    <path d="M20.6 14.6q3.4 1.7 6.8 0" fill="none" stroke={under} strokeWidth="1.3" strokeLinecap="round" />
    <path d="M14.2 26.5C12.6 18.4 17 14.4 24 14.4s11.4 4 9.8 12.1C31.6 22.6 28.2 20.6 24 20.6s-7.6 2-9.8 5.9z" fill={colour} />
    <path d="M23 16.4c-3.4.6-6 2.6-7.2 5.6M25 16.4c3.4.6 6 2.6 7.2 5.6" fill="none" stroke="#1c1418" strokeOpacity=".22" strokeWidth=".8" strokeLinecap="round" />
  </>
);
const SmallTurban = (look: { colour: string; under: string; round?: boolean }) => <g transform="translate(0 5.6)"><Turban {...look} /></g>;

const boys = [
  (l: Look) => <Child {...l} front={<path d={tousled} fill={l.hair} />} />,
  (l: Look) => <Child {...l} wear={<Straps />} front={<path d={bowl} fill={l.hair} />} />,
  (l: Look) => (
    <Child {...l} front={<><path d="M16 21q8-3.5 16 0v-5H16z" fill={l.hair} /><Curls hair={l.hair} r={3.2} at={[[15.3, 21.5], [17.2, 17.3], [21.3, 14.8], [26.2, 14.7], [30.5, 17], [32.7, 21.3]]} /></>} />
  ),
  (l: Look) => (
    <Child {...l} front={<path d={neat} fill={l.hair} />}>
      <RoundGlasses />
    </Child>
  ),
  (l: Look) => <Child {...l} wear={<Straps />} front={<path d={crew} fill={l.hair} />} />,
  (l: Look) => <Child {...l} front={<path d={spikes} fill={l.hair} />} />,
  (l: Look) => <Child {...l} wear={<Straps />} front={<Patka {...navy} />} />,
  (l: Look) => <Child {...l} front={<Patka {...saffron} />} />,
  (l: Look) => <Child {...l} front={<SmallTurban {...maroon} round />} />,
  (l: Look) => (
    <Child {...l} front={<SmallTurban {...green} />}>
      <RoundGlasses />
    </Child>
  ),
];

const girls = [
  // Two plaits
  (l: Look) => (
    <Child {...l} behind={<g fill={l.hair}><path d="M13.5 27c-3.5 1.5-5 6-3.3 10.5 2.7-.5 5-3 5.3-7zM34.5 27c3.5 1.5 5 6 3.3 10.5-2.7-.5-5-3-5.3-7z" /><path d="M13.5 30V25a10.5 11 0 0 1 21 0v5z" /></g>} front={<path d={girlParted} fill={l.hair} />}>
      <Ribbons at={[[12.8, 28.3], [35.2, 28.3]]} />
    </Child>
  ),
  // Two buns
  (l: Look) => (
    <Child {...l} behind={<><Curls hair={l.hair} r={4.3} at={[[14.8, 14.3], [33.2, 14.3]]} /><path d={cap} fill={l.hair} /></>} front={<path d={girlParted} fill={l.hair} />}>
      <Ribbons r={1.4} at={[[17, 17], [31, 17]]} />
    </Child>
  ),
  // A bob with a fringe
  (l: Look) => <Child {...l} wear={<Straps />} behind={<path d="M12.8 33.5V25a11.2 11.5 0 0 1 22.4 0v8.5q-3 1.5-6 .5H18.8q-3 1-6-.5z" fill={l.hair} />} front={<path d={bowl} fill={l.hair} />} />,
  // A ponytail
  (l: Look) => (
    <Child {...l} behind={<g fill={l.hair}><path d="M31 15c5-2.5 9 .5 8.7 6.5-.2 4.5-1.7 7.5-3.9 10-.3-4-1.8-10.5-4.8-16.5z" /><path d={cap} /></g>} front={<path d={neat} fill={l.hair} />}>
      <Ribbons at={[[32.2, 16.3]]} />
    </Child>
  ),
  // Long hair and a band
  (l: Look) => (
    <Child {...l} behind={<path d="M12.5 41V25a11.5 12 0 0 1 23 0v16z" fill={l.hair} />} front={<path d={girlParted} fill={l.hair} />}>
      <path d="M14.8 20.5q9.2-9.5 18.4 0" fill="none" stroke="#d8433f" strokeWidth="1.8" strokeLinecap="round" />
    </Child>
  ),
  // Curls and glasses
  (l: Look) => (
    <Child {...l} behind={<><path d={cap} fill={l.hair} /><Curls hair={l.hair} r={3.9} at={[[14, 21], [17, 16.3], [21.5, 14], [26.5, 14], [31, 16.3], [34, 21], [13, 26.5], [35, 26.5], [14, 31.5], [34, 31.5]]} /></>} front={<path d={girlParted} fill={l.hair} />}>
      <RoundGlasses />
    </Child>
  ),
];

export const styles = {
  male: { child: boys, adult: men, old: oldMen },
  female: { child: girls, adult: women, old: oldWomen },
};
