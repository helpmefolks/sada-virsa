// Dates may be only partly known. They are stored as a full date plus how much of it is true.
import type { T } from "./language";
import { Refused } from "./refused";

export type Precision = "exact" | "month" | "year" | "approximate";
export type LooseDate = { date: string; precision: Precision };

export const months = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

export function readDate(form: FormData, name: string): LooseDate | null {
  const [day, month, year] = ["day", "month", "year"].map((p) => String(form.get(`${name}-${p}`) ?? "").trim());
  if (!day && !month && !year) return null;
  if (!/^\d{4}$/.test(year)) throw new Refused("A date needs at least a year, such as 1940.");
  if (day && !month) throw new Refused("Add the month too, or leave out the day.");
  const date = `${year}-${(month || "1").padStart(2, "0")}-${(day || "1").padStart(2, "0")}`;
  const real = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(real.getTime()) || real.toISOString().slice(0, 10) !== date) throw new Refused("That date doesn’t exist.");
  if (date > new Date().toISOString().slice(0, 10)) throw new Refused("That date is in the future.");
  return { date, precision: form.get(`${name}-about`) ? "approximate" : day ? "exact" : month ? "month" : "year" };
}

const known = { exact: 10, month: 7, year: 4, approximate: 4 };

// Compares only the parts both dates are sure of
export function isBefore(a: LooseDate, b: LooseDate) {
  const n = Math.min(known[a.precision], known[b.precision]);
  return a.date.slice(0, n) < b.date.slice(0, n);
}

export function showDate({ date, precision }: LooseDate, t: T) {
  const [year, month, day] = date.split("-");
  if (precision === "approximate") return t("about {year}", { year });
  return [precision === "exact" && Number(day), precision !== "year" && t(months[Number(month) - 1]), year].filter(Boolean).join(" ");
}

type Life = { lifeStatus: "living" | "deceased" | "unknown"; birth: LooseDate | null; death: LooseDate | null };

const until = (birth: LooseDate | null, death: LooseDate, t: T) =>
  birth ? t("{from} to {to}", { from: yearOf(birth, t), to: yearOf(death, t) }) : t("Until {year}", { year: yearOf(death, t) });

export function lifespan({ birth, death }: Life, t: T) {
  if (death) return until(birth, death, t);
  return birth ? t("Born {year}", { year: yearOf(birth, t) }) : "";
}

// "Birthday today", or on which day if it is within two weeks. Only for the living, and only if the day is known.
export function birthdaySoon({ lifeStatus, birth }: Life, today: string, t: T) {
  if (!today || lifeStatus !== "living" || birth?.precision !== "exact") return "";
  const [year, month, day] = birth.date.split("-").map(Number);
  const now = Date.parse(today);
  const from = Number(today.slice(0, 4));
  const next = [from, from + 1].map((y) => Date.UTC(y, month - 1, day)).find((t) => t >= now)!;
  const days = Math.round((next - now) / 86400000);
  if (days > 14 || new Date(next).getUTCFullYear() === year) return "";
  if (days < 2) return t(days ? "Birthday tomorrow" : "Birthday today");
  const name = t(months[new Date(next).getUTCMonth()]);
  return t("Birthday {day} {month}", { day: new Date(next).getUTCDate(), month: t.lang === "en" ? name.slice(0, 3) : name });
}

// In years: today, or when they died. Not known without a birth date, or for someone who died at an unknown time.
export function ageOf({ lifeStatus, birth, death }: Life, today = new Date().toISOString().slice(0, 10)) {
  if (!birth || (lifeStatus === "deceased" && !death)) return null;
  const end = death?.date ?? today;
  return Number(end.slice(0, 4)) - Number(birth.date.slice(0, 4)) - (end.slice(5) < birth.date.slice(5) ? 1 : 0);
}

export const yearOf = (d: LooseDate, t: T) => (d.precision === "approximate" ? (t.lang === "en" ? "c. " : "~") : "") + d.date.slice(0, 4);

// The few words under a name on the tree, with an age only when it is sure
export function shortLife(life: Life, today: string, t: T) {
  const { lifeStatus, birth, death } = life;
  if (death) return until(birth, death, t);
  if (!birth) return "";
  const age = today && lifeStatus === "living" && birth.precision === "exact" ? ageOf(life, today) : null;
  return age && age < 120 ? t("{year}, age {age}", { year: yearOf(birth, t), age }) : yearOf(birth, t);
}
