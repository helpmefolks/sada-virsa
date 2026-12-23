"use client";

import { PlaceField } from "./fields";
import { useT } from "./language";
import type { Family, Place } from "@/lib/world";
import { landscapes } from "@/lib/landscapes";

export function FamilyFields({ family, places, admin }: { family?: Family; places: Place[]; admin: boolean }) {
  const t = useT();
  return (
    <>
      <label>
        {t("Family name")}
        <input name="surname" defaultValue={family?.surname} autoComplete="off" required />
      </label>
      <PlaceField name="from" label={t("Where they come from")} value={family?.from} places={places} admin={admin} />
      <label>
        {t("A line about them")}
        <input name="origin" defaultValue={family?.origin ?? ""} autoComplete="off" />
        <small>{t("Optional, such as “Cloth merchants since 1951”")}</small>
      </label>
      <fieldset>
        <legend>{t("Landscape for their tree")}</legend>
        <div className="landscapes">
          {Object.entries(landscapes).map(([key, l]) => (
            <label key={key}>
              <input type="radio" name="landscape" value={key} defaultChecked={key === family?.landscape} required />
              <img src={`/land/${key}-small.svg`} alt="" width={72} height={72} />
              <span>{t(l.label)}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}
