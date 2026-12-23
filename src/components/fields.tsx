"use client";

import { useState } from "react";
import { type LooseDate, months } from "@/lib/dates";
import { placeItem } from "@/lib/find";
import { type Place, placeParts, placeRest, wholePlace } from "@/lib/world";
import type { T } from "@/lib/language";
import { useT } from "./language";
import { Picker } from "./picker";

type Option = { value: string; label: string };

export function Choices({ legend, name, options, value, change }: { legend: string; name: string; options: Option[]; value?: string | null; change?: (value: string) => void }) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="choices">
        {options.map((o) => (
          <label key={o.value}>
            <input type="radio" name={name} value={o.value} defaultChecked={o.value === (value ?? undefined)} onChange={() => change?.(o.value)} required />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export const living = (t: T) => [
  { value: "living", label: t("Living") },
  { value: "deceased", label: t("No longer with us") },
];

export function DateFields({ legend, name, value }: { legend: string; name: string; value?: LooseDate | null }) {
  const t = useT();
  const [year, month, day] = value?.date.split("-") ?? [];
  const p = value?.precision;
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="date">
        <input name={`${name}-day`} aria-label={t("Day")} placeholder={t("Day")} inputMode="numeric" maxLength={2} defaultValue={p === "exact" ? Number(day) : ""} />
        <select name={`${name}-month`} aria-label={t("Month")} defaultValue={p === "exact" || p === "month" ? Number(month) : ""}>
          <option value="">{t("Month")}</option>
          {months.map((m, i) => (
            <option key={m} value={i + 1}>{t(m)}</option>
          ))}
        </select>
        <input name={`${name}-year`} aria-label={t("Year")} placeholder={t("Year")} inputMode="numeric" maxLength={4} defaultValue={year ?? ""} />
        <label className="tick">
          <input type="checkbox" name={`${name}-about`} defaultChecked={p === "approximate"} />
          {t("Approximate")}
        </label>
      </div>
    </fieldset>
  );
}

const partNames = { district: "District", state: "State", country: "Country" } as const;

// Search the places already used first. A new one needs at least a village and a state.
export function PlaceField({ name, label, value, places, admin }: { name: string; label: string; value?: Place | null; places: Place[]; admin: boolean }) {
  const t = useT();
  const [id, setId] = useState(value?.id ?? "");
  const [typed, setTyped] = useState({ village: "", state: "", focus: false });
  const [more, setMore] = useState(false);
  const at = places.find((p) => p.id === id);
  // Others use the same place, so only the admin can change what is already filled in
  const parts = placeParts.filter((k) => !at || admin || !at[k]);
  const items = [
    { id: "new", label: t("Add a new place"), always: true },
    ...places.map(placeItem),
    ...(value || id ? [{ id: "", label: t("Not known"), always: true }] : []),
  ];
  function choose(id: string, text: string, focus: boolean) {
    const [village, state, ...rest] = text.split(",").map((t) => t.trim());
    setTyped(state && !rest.length ? { village, state, focus } : { village: text.trim(), state: "", focus });
    setId(id);
    setMore(false);
  }
  // Nothing typed is lost: it is a place we know, or a new one
  function left(text: string) {
    const same = places.filter((p) => [p.name, wholePlace(p), `${p.name}, ${p.state}`].some((n) => n.toLowerCase() === text.toLowerCase()));
    const id = !text ? "" : same.length === 1 ? same[0].id : "new";
    choose(id, text, false);
    return id;
  }
  const part = (k: (typeof placeParts)[number], required = false) => (
    <label key={k}>
      {t(partNames[k])}
      <input name={`${name}-${k}`} defaultValue={at ? (at[k] ?? "") : k === "state" ? typed.state : ""} autoFocus={k === "state" && !at && typed.focus && !!typed.village} autoComplete="off" maxLength={120} required={required} />
    </label>
  );
  // An old place without a state is asked for it once someone chooses it
  const lacking = !!at && !at.state && id !== value?.id;
  return (
    <div className="where">
      <Picker label={label} hint={t("Search for a village or city")} items={items} start={value?.id} pick={(id, text) => choose(id, text, true)} left={left} />
      {at && <input type="hidden" name={name} value={at.name} />}
      {at && <input type="hidden" name={`${name}-id`} value={id} />}
      {at && placeRest(at) && <small>{placeRest(at)}</small>}
      {id === "new" && (
        <fieldset className="parts" key={typed.village}>
          <legend>{t("New place")}</legend>
          <label>
            {t("Village or city")}
            <input name={name} defaultValue={typed.village} autoFocus={typed.focus && !typed.village} autoComplete="off" maxLength={120} required />
          </label>
          {part("state", true)}
          {more && part("district")}
          {more && part("country")}
        </fieldset>
      )}
      {at && (more || lacking) && (
        <fieldset className="parts" key={id}>
          <legend>{t("More about {about}", { about: at.name })}</legend>
          {parts.map((k) => part(k, k === "state" && lacking))}
          <small>{t("This will show everywhere {place} is used.", { place: at.name })}</small>
        </fieldset>
      )}
      {(id === "new" || (at && parts.length > 0 && !lacking)) && !more && (
        <button type="button" className="link little" onClick={() => setMore(true)}>
          {t(!at ? "Add district or country" : admin ? "Change its details" : "Add missing details")}
        </button>
      )}
    </div>
  );
}
