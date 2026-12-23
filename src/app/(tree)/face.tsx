import { ageOf } from "@/lib/dates";
import type { Person } from "@/lib/world";
import { styles } from "./face-styles";

const skins = ["#c98e62", "#a96f45", "#d9a577", "#8f5a37"];
const hairs = ["#221a1c", "#33221c", "#1c1c28"];
const greys = ["#e4e1dc", "#d3cec8", "#efedea"];
const cloths = ["#b8483f", "#2e6f8e", "#d99a35", "#5a7d3a", "#7a4a8c", "#cf6f91", "#eee6da"];
const backs = ["#bcd3da", "#e6cfae", "#c9d3b4", "#d9c3d3", "#b9c4de"];

// A drawn face for someone without a photo: a boy, man or old man, a girl, woman or old woman, each in several styles.
// The style is the one chosen for them. Until someone chooses, it is picked from the person's id like the colours are,
// so it looks random but always stays the same for one person.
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

  const h = numberOf(person.id);
  const age = ageOf(person);
  const stage = age === null ? "adult" : age < 18 ? "child" : age >= 60 ? "old" : "adult";
  const choices = styles[gender][stage];
  const Drawn = choices[styleOf(person)] ?? choices[0];
  return (
    <Box back={backs[(h >>> 6) % 5]}>
      <Drawn skin={skins[h % 4]} hair={(stage === "old" ? greys : hairs)[h % 3]} cloth={cloths[(h >>> 3) % 7]} />
    </Box>
  );
}

function numberOf(id: string) {
  let h = 7;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}
const RANDOM = 6; // how many of the styles are given out at random
export const styleOf = (p: Pick<Person, "id" | "avatar">) => p.avatar ?? (numberOf(p.id) >>> 9) % RANDOM;
export const styleCount = (gender: "male" | "female") => styles[gender].adult.length;

const Box = ({ back, children }: { back: string; children: React.ReactNode }) => (
  <svg x="-5" y="4" width="94" height="94" viewBox="0 0 48 48">
    <rect width="48" height="48" fill={back} />
    {children}
  </svg>
);
