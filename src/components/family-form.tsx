import { landscapes } from "@/lib/landscapes";

export function FamilyFields({ family }: { family?: { surname: string; origin: string | null; landscape: string } }) {
  return (
    <>
      <label>
        Family name
        <input name="surname" defaultValue={family?.surname} autoComplete="off" required />
      </label>
      <label>
        Where they come from
        <input name="origin" defaultValue={family?.origin ?? ""} autoComplete="off" />
        <small>Optional, such as “Cloth merchants from Lahore”</small>
      </label>
      <fieldset>
        <legend>Landscape for their tree</legend>
        <div className="landscapes">
          {Object.entries(landscapes).map(([key, l]) => (
            <label key={key}>
              <input type="radio" name="landscape" value={key} defaultChecked={key === family?.landscape} required />
              <img src={`/land/${key}-small.svg`} alt="" width={72} height={72} />
              <span>{l.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}
