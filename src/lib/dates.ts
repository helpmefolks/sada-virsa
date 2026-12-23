// Dates may be only partly known. They are stored as a full date plus how much of it is true.
import { Refused } from "./attempt";

export type Precision = "exact" | "month" | "year" | "approximate";
export type LooseDate = { date: string; precision: Precision };

export const months = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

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

export function showDate({ date, precision }: LooseDate) {
  const [year, month, day] = date.split("-");
  if (precision === "approximate") return `about ${year}`;
  return [precision === "exact" && Number(day), precision !== "year" && months[Number(month) - 1], year].filter(Boolean).join(" ");
}

type Life = { lifeStatus: "living" | "deceased" | "unknown"; birth: LooseDate | null; death: LooseDate | null };

export function lifespan({ lifeStatus, birth, death }: Life) {
  if (death) return birth ? `${yearOf(birth)} to ${yearOf(death)}` : `Died ${yearOf(death)}`;
  if (lifeStatus === "deceased") return birth ? `Born ${yearOf(birth)}, has died` : "Has died";
  return birth ? `Born ${yearOf(birth)}` : "";
}

// In years: today, or when they died. Not known without a birth date, or for someone who died at an unknown time.
export function ageOf({ lifeStatus, birth, death }: Life) {
  if (!birth || (lifeStatus === "deceased" && !death)) return null;
  const end = death?.date ?? new Date().toISOString().slice(0, 10);
  return Number(end.slice(0, 4)) - Number(birth.date.slice(0, 4)) - (end.slice(5) < birth.date.slice(5) ? 1 : 0);
}

export const yearOf = (d: LooseDate) => (d.precision === "approximate" ? "c. " : "") + d.date.slice(0, 4);

// The few words under a name on the tree
export function shortLife({ lifeStatus, birth, death }: Life) {
  if (death) return birth ? `${yearOf(birth)} to ${yearOf(death)}` : `Died ${yearOf(death)}`;
  if (lifeStatus === "deceased") return birth ? `${yearOf(birth)}, died` : "Has died";
  return birth ? yearOf(birth) : "";
}
