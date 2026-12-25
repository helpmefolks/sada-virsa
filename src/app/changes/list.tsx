"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Fragment, useState, useSyncExternalStore } from "react";
import { useT } from "@/components/language";
import { Picker } from "@/components/picker";
import { showDate } from "@/lib/dates";
import type { Item } from "@/lib/find";
import { accessActions, actions, type Detail, type Entry, type Kind, kinds } from "@/lib/changes";
import type { Key } from "@/lib/language";

const STEP = 40; // shown at once
const DAY = 86_400_000;
const periods = { 1: "Today", 7: "Last 7 days", 30: "Last 30 days", 365: "Last 12 months" } as const;

// The time is told in the reader's own place, which only their browser knows
const useHere = () => useSyncExternalStore(() => () => {}, () => true, () => false);

const words = (d: Detail) => [d.label, d.old, d.now];

// Long words, such as a story, wait until they are asked for
function Value({ text, was }: { text: string; was?: boolean }) {
  const shown = was ? <del>{text}</del> : text;
  return text.length > 140 ? <details><summary>{text.slice(0, 70).trim()}…</summary>{shown}</details> : shown;
}

function Details({ of }: { of: Detail[] }) {
  const t = useT();
  if (!of.length) return null;
  return (
    <dl>
      {of.map((d, i) => (
        <Fragment key={i}>
          <dt>{d.label}</dt>
          <dd>
            {d.old && <Value text={d.old} was />}
            {d.old && d.now && <span aria-label={t("now")}> → </span>}
            {d.now && <Value text={d.now} />}
          </dd>
        </Fragment>
      ))}
    </dl>
  );
}

// Either log. Families are given only for the one about the trees.
export function LogList({ entries, families, accounts }: { entries: Entry[]; families?: Item[]; accounts: Item[] }) {
  const t = useT();
  const here = useHere();
  // What is asked for stays in the address, so Back from a person returns to the same list
  const params = useSearchParams();
  const asked = (key: string) => params.get(key) ?? "";
  const [most, setMost] = useState(STEP);
  const [cleared, setCleared] = useState(0); // empties the boxes people type in
  const [clearing, setClearing] = useState(false);
  if (clearing && !params.size) {
    // Only now, when the address has really changed, or they would fill in the old choice again
    setClearing(false);
    setCleared(cleared + 1);
  }
  function ask(key: string, value: string) {
    const next = new URLSearchParams(location.search);
    if (value) next.set(key, value);
    else next.delete(key);
    history.replaceState(null, "", next.size ? `?${next}` : location.pathname);
    setMost(STEP);
  }
  if (!here) return null;

  const familyOf = new Map(families?.map((f) => [f.id, f.label]));
  const names: Record<string, Key> = families ? actions : accessActions;
  const wanted = asked("find").toLowerCase().split(/\s+/).filter(Boolean);
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const since = asked("since") ? start.getTime() - (Number(asked("since")) - 1) * DAY : 0;
  const found = entries.filter((c) => {
    if (c.at < since) return false;
    if (asked("kind") && !c.kinds.includes(asked("kind") as Kind)) return false;
    if (asked("by") && c.by !== asked("by") && c.whom !== asked("by")) return false;
    if (asked("family") && !c.familyIds.includes(asked("family"))) return false;
    if (!wanted.length) return true;
    const text = [c.name, ...[c, ...c.also].flatMap((a) => [a.name, ...a.details.flatMap(words)]), ...c.familyIds.map((id) => familyOf.get(id)), c.byName].join(" ").toLowerCase();
    return wanted.every((w) => text.includes(w));
  });
  const action = asked("what");
  const shown = action ? found.filter((c) => c.action === action) : found;

  // The site's own words for the months, since not every browser knows them in Punjabi
  const dayName = (at: number) => {
    const d = new Date(at);
    const two = (n: number) => String(n).padStart(2, "0");
    return showDate({ date: `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`, precision: "exact" }, t);
  };
  const time = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit" });
  const days = new Map<string, Entry[]>();
  for (const c of shown.slice(0, most)) {
    const day = dayName(c.at);
    days.set(day, [...(days.get(day) ?? []), c]);
  }
  const choose = (key: string, label: string, any: string, options: [string, string][]) => (
    <label>
      {label}
      <select value={asked(key)} onChange={(e) => ask(key, e.target.value)}>
        <option value="">{any}</option>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </label>
  );
  // The same, for lists long enough to type in
  const find = (key: string, label: string, any: string, options: Item[]) => (
    <Picker key={`${key}${cleared}`} label={label} items={[{ id: "", label: any, always: true }, ...options]} start={asked(key)} pick={(id) => ask(key, id)} />
  );
  return (
    <>
      <div className="seek">
        <label>
          {t("Search")}
          <input type="search" key={cleared} defaultValue={asked("find")} placeholder={t(families ? "A name, a family or a place" : "A name")} autoComplete="off" onChange={(e) => ask("find", e.target.value.trim())} />
        </label>
        {families && find("family", t("Family"), t("All families"), families)}
        {find("by", t("Who"), t("Anyone"), accounts)}
        {families && choose("kind", t("About"), t("Everything"), (Object.keys(kinds) as Kind[]).map((k) => [k, t(kinds[k])]))}
        {choose("since", t("When"), t("Any time"), Object.entries(periods).map(([n, k]) => [n, t(k)]))}
      </div>
      <div className="choices" role="group" aria-label={t("What happened?")}>
        {["", ...Object.keys(names)].map((a) => (
          <label key={a}>
            <input type="radio" name="what" checked={action === a} onChange={() => ask("what", a)} />
            <span>{t(a ? names[a] : "Everything")} ({a ? found.filter((c) => c.action === a).length : found.length})</span>
          </label>
        ))}
      </div>
      {params.size > 0 && (
        <button type="button" className="link" onClick={() => {
          history.replaceState(null, "", location.pathname);
          setClearing(true);
        }}>{t("Show everything again")}</button>
      )}

      <div aria-live="polite">{!shown.length && <p className="nothing">{t("Nothing here. Try another word or choice.")}</p>}</div>
      {[...days].map(([day, list]) => (
        <section key={day} className="day">
          <h2>{day}</h2>
          <ul>
            {list.map((c) => (
              <li key={c.key}>
                <span className={`did ${c.action}`}>{t(names[c.action])}</span>
                <div>
                  <b>{c.href ? <Link href={c.href}>{c.name}</Link> : c.name}</b>
                  <small>
                    {[c.kinds[0] && t(kinds[c.kinds[0]]), ...c.familyIds.filter(() => c.kinds[0] !== "family").map((id) => familyOf.get(id)), c.byName && t("by {name}", { name: c.byName }), time.format(c.at).replace(/\s/, "\u00a0")].filter(Boolean).join(" · ")}
                  </small>
                  <Details of={c.details} />
                  {c.also.length > 0 && (
                    <details>
                      <summary>{t("Saved with it: {n}", { n: c.also.length })}</summary>
                      <ul>{c.also.map((a, i) => <li key={i}>{a.name}<Details of={a.details} /></li>)}</ul>
                    </details>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {shown.length > most && <button type="button" className="button light" onClick={() => setMost(most + STEP)}>{t("Show more")}</button>}
      <p className="quiet">{t(families ? "For what was changed or deleted before this record began, only the date is known." : "Sign-ins, passwords and downloads from before this record began are not known.")}</p>
    </>
  );
}
