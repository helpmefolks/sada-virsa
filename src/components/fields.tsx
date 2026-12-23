import { type LooseDate, months } from "@/lib/dates";

type Option = { value: string; label: string };

export function Choices({ legend, name, options, value }: { legend: string; name: string; options: Option[]; value?: string | null }) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="choices">
        {options.map((o) => (
          <label key={o.value}>
            <input type="radio" name={name} value={o.value} defaultChecked={o.value === (value ?? undefined)} required />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export const living = [
  { value: "living", label: "Living" },
  { value: "deceased", label: "Deceased" },
];

export function DateFields({ legend, name, value }: { legend: string; name: string; value?: LooseDate | null }) {
  const [year, month, day] = value?.date.split("-") ?? [];
  const p = value?.precision;
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="date">
        <input name={`${name}-day`} aria-label="Day" placeholder="Day" inputMode="numeric" maxLength={2} defaultValue={p === "exact" ? Number(day) : ""} />
        <select name={`${name}-month`} aria-label="Month" defaultValue={p === "exact" || p === "month" ? Number(month) : ""}>
          <option value="">Month</option>
          {months.map((m, i) => (
            <option key={m} value={i + 1}>{m}</option>
          ))}
        </select>
        <input name={`${name}-year`} aria-label="Year" placeholder="Year" inputMode="numeric" maxLength={4} defaultValue={year ?? ""} />
        <label className="tick">
          <input type="checkbox" name={`${name}-about`} defaultChecked={p === "approximate"} />
          Approximate
        </label>
      </div>
    </fieldset>
  );
}

// Any name will do. Places already used are suggested while typing.
export function PlaceField({ name, label, value, places }: { name: string; label: string; value?: string | null; places: string[] }) {
  return (
    <label>
      {label}
      <input name={name} list={`${name}-places`} defaultValue={value ?? ""} autoComplete="off" maxLength={120} />
      <datalist id={`${name}-places`}>{places.map((p) => <option key={p} value={p} />)}</datalist>
    </label>
  );
}
