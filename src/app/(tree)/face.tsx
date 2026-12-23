import { ageOf } from "@/lib/dates";
import type { Person } from "@/lib/world";

const skins = ["#c98e62", "#a96f45", "#d9a577", "#8f5a37"];
const hairs = ["#221a1c", "#33221c", "#1c1c28"];
const cloths = ["#b8483f", "#2e6f8e", "#d99a35", "#5a7d3a", "#7a4a8c", "#cf6f91", "#eee6da"];
const backs = ["#bcd3da", "#e6cfae", "#c9d3b4", "#d9c3d3", "#b9c4de"];

// A drawn face for someone without a photo: a boy, man or old man, a girl, woman or old woman.
// Colours differ from person to person but always stay the same for one person.
export function Face({ person }: { person: Person }) {
  const { gender } = person;
  if (gender !== "male" && gender !== "female")
    return (
      <Box back="#a9b1c1">
        <g fill="#e3e7ee">
          <circle cx="24" cy="21" r="10.5" />
          <path d="M6 50c0-11 8-15 18-15s18 4 18 15z" />
        </g>
      </Box>
    );

  let h = 7;
  for (const c of person.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const age = ageOf(person);
  const stage = age === null ? "adult" : age < 18 ? "child" : age >= 60 ? "old" : "adult";
  const look = { skin: skins[h % 4], hair: stage === "old" ? "#e4e1dc" : hairs[h % 3], cloth: cloths[(h >>> 3) % 7], extra: h % 3 === 0 };
  const Drawn = { male: { child: Boy, adult: Man, old: OldMan }, female: { child: Girl, adult: Woman, old: OldWoman } }[gender][stage];
  return (
    <Box back={backs[(h >>> 6) % 5]}>
      <Drawn {...look} />
    </Box>
  );
}

const Box = ({ back, children }: { back: string; children: React.ReactNode }) => (
  <svg x="-5" y="4" width="94" height="94" viewBox="0 0 48 48">
    <rect width="48" height="48" fill={back} />
    {children}
  </svg>
);

type Look = { skin: string; hair: string; cloth: string; extra: boolean };

/* ---------- The parts ---------- */
const Shoulders = ({ cloth }: { cloth: string }) => <path d="M5 50c0-11 8-15 19-15s19 4 19 15z" fill={cloth} />;
const Collar = ({ skin }: { skin: string }) => <path d="M20 35l4 6 4-6z" fill={skin} />;
const Drape = () => <path d="M15 36l20 14H9z" fill="#fff" fillOpacity=".35" />;
const Head = ({ skin }: { skin: string }) => (
  <g fill={skin}>
    <path d="M20.5 28h7v7a3.5 3.5 0 0 1-7 0z" />
    <ellipse cx="24" cy="22" rx="8.7" ry="10.3" />
  </g>
);
const Features = () => (
  <>
    <g fill="#2a1c18">
      <circle cx="20.6" cy="22" r="1" />
      <circle cx="27.4" cy="22" r="1" />
    </g>
    <path d="M21 27.6q3 2.2 6 0" fill="none" stroke="#5a2c22" strokeLinecap="round" />
  </>
);
const Glasses = () => (
  <g fill="#fff" fillOpacity=".18" stroke="#3a3434" strokeWidth=".8">
    <circle cx="20.3" cy="22.2" r="2.9" />
    <circle cx="27.7" cy="22.2" r="2.9" />
    <path d="M23.2 22h1.6M17.4 21.6l-1.9-.6M30.6 21.6l1.9-.6" />
  </g>
);
// Lines of age beside the eyes and mouth
const Lines = () => <path d="M18.8 25.6q-.7 1.6.1 3M29.2 25.6q.7 1.6-.1 3M20.8 15.6h6.4M21.6 17.3h4.8" fill="none" stroke="#3a1d10" strokeOpacity=".32" strokeWidth=".6" strokeLinecap="round" />;
// Smaller and rounder, with bigger eyes
const Child = ({ skin }: { skin: string }) => (
  <>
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
  </>
);
const SmallShoulders = ({ cloth }: { cloth: string }) => <path d="M10.5 50c0-8.5 6-11.5 13.5-11.5s13.5 3 13.5 11.5z" fill={cloth} />;

/* ---------- The six ---------- */
const Man = ({ skin, hair, cloth, extra }: Look) => (
  <>
    <Shoulders cloth={cloth} />
    <Collar skin={skin} />
    <Head skin={skin} />
    <path d="M14.6 21c-.6-9 4.4-12 9.4-12s10 3 9.4 12c-1-4-2.4-5.5-4-6-3.5 1-7.5 1-10.8 0-1.600.5-3 2-4 6z" fill={hair} />
    {extra && <path d="M19.5 26.5c2-1.6 7-1.6 9 0-2 .8-7 .8-9 0z" fill={hair} />}
    <Features />
  </>
);

const Woman = ({ skin, hair, cloth }: Look) => (
  <>
    <path d="M12 38V21a12 13 0 0 1 24 0v17z" fill={hair} />
    <Shoulders cloth={cloth} />
    <Drape />
    <Head skin={skin} />
    <path d="M14.8 22c0-9 5-11.5 9.2-11.5s9.2 2.5 9.2 11.5c-2-5-5.5-7-9.2-8.5-3.7 1.5-7.2 3.5-9.2 8.5z" fill={hair} />
    <Features />
  </>
);

// Hair only at the sides, a white moustache and glasses
const OldMan = ({ skin, hair, cloth, extra }: Look) => (
  <>
    <Shoulders cloth={cloth} />
    <Collar skin={skin} />
    <Head skin={skin} />
    <path d="M15.7 25.5c-2.8-3.5-2.3-9.8 1.7-12.7-.5 3.2-1 6-.7 9.2zM32.3 25.5c2.8-3.5 2.3-9.8-1.7-12.700.5 3.2 1 6 .7 9.2z" fill={hair} />
    {extra && <path d="M17.3 13c1.5-3 4-4.2 6.7-4.2s5.2 1.2 6.7 4.2c-4-1.5-9.4-1.5-13.4 0z" fill={hair} />}
    <Lines />
    <Features />
    <path d="M18.8 27.3c1.5-2.3 4-2.3 5.2-1.2 1.2-1.1 3.7-1.1 5.2 1.2-2 .9-4 .7-5.2-.2-1.200.9-3.2 1.1-5.200.2z" fill={hair} />
    <Glasses />
  </>
);

// White hair, parted and tied in a bun
const OldWoman = ({ skin, hair, cloth, extra }: Look) => (
  <>
    <circle cx="24" cy="8.6" r="4.6" fill={hair} />
    <path d="M13 26V21a11 12 0 0 1 22 0v5z" fill={hair} />
    <Shoulders cloth={cloth} />
    <Drape />
    <Head skin={skin} />
    <path d="M14.8 22c0-9 5-11.5 9.2-11.5s9.2 2.5 9.2 11.5c-2-5-5.5-7-9.2-8.5-3.7 1.5-7.2 3.5-9.2 8.5z" fill={hair} />
    <path d="M24 11v2.5" stroke="#a9a49d" strokeWidth=".7" strokeLinecap="round" />
    <Lines />
    <Features />
    {!extra && <Glasses />}
  </>
);

const Boy = ({ skin, hair, cloth }: Look) => (
  <>
    <SmallShoulders cloth={cloth} />
    <Child skin={skin} />
    <path d="M14.5 25.5c-1.2-8 3-12.3 7.7-12.3l1.5-1.700.7 1.6 2.4-1 -.2 1.6c4.500.8 8 4.8 6.9 11.8-.8-2.5-1.8-4-3-4.7-2.5 1-4 .2-5.5-.9-2.5 1.7-5.2 1.9-7.7 1.3-1.300.9-2.3 2.2-2.8 4.3z" fill={hair} />
  </>
);

// Two plaits with ribbons
const Girl = ({ skin, hair, cloth }: Look) => (
  <>
    <g fill={hair}>
      <path d="M13.5 27c-3.5 1.5-5 6-3.3 10.5 2.7-.5 5-3 5.3-7zM34.5 27c3.5 1.5 5 6 3.3 10.5-2.7-.5-5-3-5.3-7z" />
      <path d="M13.5 30V25a10.5 11 0 0 1 21 0v5z" />
    </g>
    <SmallShoulders cloth={cloth} />
    <Child skin={skin} />
    <path d="M14.5 26c0-8.5 4.5-11.8 9.5-11.8s9.5 3.3 9.5 11.8c-1.3-4.5-4.5-6.8-9.5-8.3-5 1.5-8.2 3.8-9.5 8.3z" fill={hair} />
    <g fill="#d8433f">
      <circle cx="12.8" cy="28.3" r="1.9" />
      <circle cx="35.2" cy="28.3" r="1.9" />
    </g>
  </>
);
