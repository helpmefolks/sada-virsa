import { useState } from "react";
import { useT } from "@/components/language";
import { Picker } from "@/components/picker";
import { familyItem } from "@/lib/find";
import type { Family } from "@/lib/world";

// The family someone was born into: not known, one already here, or a new one started by its name.
// A form about two people puts an id after the field names.
export function HomeField({ families, start = "", label, id = "" }: { families: Family[]; start?: string; label?: string; id?: string }) {
  const t = useT();
  const [family, setFamily] = useState(start);
  return (
    <>
      <Picker
        name={`family${id}`}
        label={label ?? t("Family they were born into")}
        hint={t("Type a surname")}
        start={start}
        pick={setFamily}
        items={[{ id: "", label: t("Not known"), always: true }, ...families.map((f) => familyItem(f, t)), { id: "new", label: t("A family not listed here"), always: true }]}
      />
      {family === "new" && (
        <label>
          {t("Name of that family")}
          <input name={`surname${id}`} autoComplete="off" required />
        </label>
      )}
    </>
  );
}
