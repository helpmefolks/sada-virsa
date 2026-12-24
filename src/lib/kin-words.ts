// Family words in Punjabi and Hindi. They tell apart the father's and mother's side, and elder from younger,
// which English does not. A word nobody uses for a far relative becomes "relative".
import { isBefore } from "./dates";
import type { Graph, Person } from "./world";

type Two = readonly [pa: string, hi: string];
// How "your" and "of" agree with the word: elders and women always the same way, younger men another
type Form = "elder" | "her" | "young";
type Word = { say: Two; form: Form; your?: Form; wed?: Word }; // your: in "your grandfather’s sister", "your" goes with the grandfather

const elder = (pa: string, hi: string, wed?: Word): Word => ({ say: [pa, hi], form: "elder", wed });
const her = (pa: string, hi: string, wed?: Word): Word => ({ say: [pa, hi], form: "her", wed });
const young = (pa: string, hi: string, wed?: Word): Word => ({ say: [pa, hi], form: "young", wed });

const husband = elder("ਪਤੀ", "पति");
const wife = her("ਪਤਨੀ", "पत्नी");
const partner = elder("ਜੀਵਨ ਸਾਥੀ", "जीवनसाथी");
const relative = elder("ਰਿਸ਼ਤੇਦਾਰ", "रिश्तेदार");
const far = elder("ਦੂਰ ਦੇ ਰਿਸ਼ਤੇਦਾਰ", "दूर के रिश्तेदार");
const father = elder("ਪਿਤਾ", "पिता");
const mother = her("ਮਾਤਾ", "माता");
const brother = elder("ਭਰਾ", "भाई", her("ਭਾਬੀ", "भाभी"));
const sister = her("ਭੈਣ", "बहन", elder("ਜੀਜਾ", "जीजा"));
const son = young("ਪੁੱਤਰ", "बेटा", her("ਨੂੰਹ", "बहू"));
const daughter = her("ਧੀ", "बेटी", elder("ਜਵਾਈ", "दामाद"));

const isHer = (p: Person | undefined) => p?.gender === "female";
const by = (p: Person | undefined, m: Word, f: Word, n = relative) => (p?.gender === "male" ? m : isHer(p) ? f : n);

const joins = { elder: ["ਦੇ", "के"], her: ["ਦੀ", "की"], young: ["ਦਾ", "का"] } as const;
const yours = { elder: ["ਤੁਹਾਡੇ", "आपके"], her: ["ਤੁਹਾਡੀ", "आपकी"], young: ["ਤੁਹਾਡਾ", "आपका"] } as const;
// बेटा becomes बेटे before another word
const bent = (w: Word, l: 0 | 1) => (w.form === "young" ? w.say[l].replace(/ा$/, "े").replace(/ਾ$/, "ੇ") : w.say[l]);
const of = (whose: Word, what: Word): Word => ({
  say: [0, 1].map((l) => `${bent(whose, l as 0 | 1)} ${joins[what.form][l]} ${what.say[l]}`) as unknown as Two,
  form: what.form,
  your: whose.form === "young" ? "elder" : whose.form,
});

const older = (a: Person, b: Person) => (a.birth && b.birth ? isBefore(a.birth, b.birth) : !!a.birthOrder && !!b.birthOrder && a.birthOrder < b.birthOrder);

// up: from you to the shared ancestor. down: from someone up to the same one. Both start with the person themselves.
function word(up: Person[], down: Person[]): Word {
  const [who] = down;
  const [u, d] = [up.length - 1, down.length - 1];
  const mothers = isHer(up[1]);
  const grand = (p: Person) => (mothers ? by(p, elder("ਨਾਨਾ", "नाना"), her("ਨਾਨੀ", "नानी")) : by(p, elder("ਦਾਦਾ", "दादा"), her("ਦਾਦੀ", "दादी")));
  if (!d) {
    if (u === 1) return by(who, father, mother);
    if (u === 2) return grand(who);
    if (u !== 3) return elder("ਵੱਡੇ-ਵਡੇਰੇ", "पूर्वज");
    if (isHer(up[2])) return of(grand(up[2]), by(who, father, mother));
    return mothers ? by(who, elder("ਪੜਨਾਨਾ", "परनाना"), her("ਪੜਨਾਨੀ", "परनानी")) : by(who, elder("ਪੜਦਾਦਾ", "परदादा"), her("ਪੜਦਾਦੀ", "परदादी"));
  }
  if (!u) {
    const viaHer = isHer(down[d - 1]);
    if (d === 1) return by(who, son, daughter);
    if (d === 2) return viaHer ? by(who, young("ਦੋਹਤਾ", "नाती"), her("ਦੋਹਤੀ", "नातिन")) : by(who, young("ਪੋਤਾ", "पोता"), her("ਪੋਤੀ", "पोती"));
    if (d === 3) return viaHer ? by(who, young("ਪੜਦੋਹਤਾ", "परनाती"), her("ਪੜਦੋਹਤੀ", "परनातिन")) : by(who, young("ਪੜਪੋਤਾ", "परपोता"), her("ਪੜਪੋਤੀ", "परपोती"));
    return elder("ਵੰਸ਼ਜ", "वंशज");
  }
  const side = down[d - 1]; // the brother or sister of someone in your own line
  if (u === 1) {
    if (d === 1) return by(who, brother, sister);
    const child = (p: Person) => (isHer(side) ? by(p, young("ਭਾਣਜਾ", "भांजा"), her("ਭਾਣਜੀ", "भांजी")) : by(p, young("ਭਤੀਜਾ", "भतीजा"), her("ਭਤੀਜੀ", "भतीजी")));
    return d === 2 ? child(who) : d === 3 ? of(child(down[1]), by(who, son, daughter)) : far;
  }
  if (u === 2 && d === 1) {
    if (mothers) return by(who, elder("ਮਾਮਾ", "मामा", her("ਮਾਮੀ", "मामी")), her("ਮਾਸੀ", "मौसी", elder("ਮਾਸੜ", "मौसा")));
    const uncle = older(who, up[1]) ? elder("ਤਾਇਆ", "ताऊ", her("ਤਾਈ", "ताई")) : elder("ਚਾਚਾ", "चाचा", her("ਚਾਚੀ", "चाची"));
    return by(who, uncle, her("ਭੂਆ", "बुआ", elder("ਫੁੱਫੜ", "फूफा")));
  }
  if (u === 2 && d === 2) {
    const kinds = mothers ? (isHer(side) ? ["ਮਸੇਰ", "मौसेर"] : ["ਮਮੇਰ", "ममेर"]) : isHer(side) ? ["ਫੁਫੇਰ", "फुफेर"] : ["ਚਚੇਰ", "चचेर"];
    return by(who, elder(`${kinds[0]}ੇ ਭਰਾ`, `${kinds[1]}े भाई`), her(`${kinds[0]}ੀ ਭੈਣ`, `${kinds[1]}ी बहन`));
  }
  if (u === 3 && d === 1) return of(grand(up[2]), by(who, brother, sister));
  return far;
}

// The shortest way up from someone to an ancestor, starting with themselves
export function climb(graph: Graph, from: string, to: string): Person[] {
  let ways = [[graph.person(from)!]];
  for (;;) {
    const found = ways.find((w) => w.at(-1)!.id === to);
    if (found) return found;
    ways = ways.flatMap((w) => graph.parents(w.at(-1)!.id).map((p) => [...w, p]));
  }
}

const wordFor = (graph: Graph, you: string, id: string, shared: string) => word(climb(graph, you, shared), climb(graph, id, shared));
const at = (lang: "pa" | "hi") => (lang === "pa" ? 0 : 1);

// "Your", or "Asha’s" when the words are about someone else
const belongs = (whose: string | undefined, form: Form, l: 0 | 1) => (whose ? `${whose} ${joins[form][l]}` : yours[form][l]);

export function yourKin(graph: Graph, you: string, id: string, shared: string, lang: "pa" | "hi", whose?: string) {
  const w = wordFor(graph, you, id, shared);
  return `${belongs(whose, w.your ?? w.form, at(lang))} ${w.say[at(lang)]}`;
}

const spouse = (p: Person | undefined) => by(p, husband, wife, partner);
export const yourSpouse = (p: Person | undefined, lang: "pa" | "hi", whose?: string) => `${belongs(whose, spouse(p).form, at(lang))} ${spouse(p).say[at(lang)]}`;

// Someone married to a relative of yours: चाची, or "the wife of" when there is no word for it
export function spouseOfKin(graph: Graph, you: string, relativeId: string, name: string, p: Person | undefined, shared: string, lang: "pa" | "hi", whose?: string) {
  const l = at(lang);
  const w = wordFor(graph, you, relativeId, shared);
  if (w.wed && (w.wed.form === "her") === isHer(p)) return `${belongs(whose, w.wed.form, l)} ${w.wed.say[l]}`;
  const s = spouse(p);
  return `${belongs(whose, w.your ?? (w.form === "young" ? "elder" : w.form), l)} ${bent(w, l)} ${name} ${joins[s.form][l]} ${s.say[l]}`;
}
