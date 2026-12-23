"use client";

import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { Choices, living } from "@/components/fields";
import type { Result } from "@/lib/attempt";

type Brief = { id: string; name: string };
type Props = {
  action: (before: Result, form: FormData) => Promise<Result>;
  name: string;
  gender: string | null;
  parents: (string | null)[];
  partners: Brief[];
  siblings: Brief[];
  childrenWithOneParent: Brief[];
  families: Brief[];
  everyone: (Brief & { gender: string | null; about: string })[];
};

export function RelativeForm(props: Props) {
  const [relationship, setRelationship] = useState("");
  const [existing, setExisting] = useState(false);
  const [family, setFamily] = useState("");

  const { name, parents } = props;
  const parent = relationship === "father" || relationship === "mother";
  const spouse = relationship === "husband" || relationship === "wife";
  const child = relationship === "son" || relationship === "daughter";
  const pick = existing && (parent || spouse);
  const gender = relationship === "father" || relationship === "husband" ? "male" : "female";
  const sharing = parent ? props.siblings : spouse ? props.childrenWithOneParent : [];

  const options = [
    ...(parents.length < 2 ? ["father", "mother"].filter((r) => !parents.includes(r === "father" ? "male" : "female")) : []),
    ...(props.gender === "male" ? ["wife"] : props.gender === "female" ? ["husband"] : ["husband", "wife"]),
    "son",
    "daughter",
    ...(parents.length ? ["brother", "sister"] : []),
  ];

  return (
    <ActionForm action={props.action} button="Add to the tree">
      <fieldset>
        <legend>Who are they to {name}?</legend>
        <div className="choices">
          {options.map((r) => (
            <label key={r}>
              <input type="radio" name="relationship" value={r} checked={relationship === r} onChange={() => setRelationship(r)} required />
              <span>{r[0].toUpperCase() + r.slice(1)}</span>
            </label>
          ))}
        </div>
        {!parents.length && <small>To add a brother or sister, add a parent first.</small>}
      </fieldset>

      {(parent || spouse) && (
        <fieldset>
          <legend>Are they already on this site?</legend>
          <div className="choices">
            <label>
              <input type="radio" name="who" value="new" checked={!existing} onChange={() => setExisting(false)} />
              <span>No, add them</span>
            </label>
            <label>
              <input type="radio" name="who" value="existing" checked={existing} onChange={() => setExisting(true)} />
              <span>Yes, choose them</span>
            </label>
          </div>
        </fieldset>
      )}

      {pick ? (
        <label>
          Person
          <select name="existing" defaultValue="" key={gender} required>
            <option value="" disabled>Choose a person</option>
            {props.everyone
              .filter((p) => !p.gender || p.gender === gender)
              .map((p) => (
                <option key={p.id} value={p.id}>{p.about ? `${p.name} (${p.about})` : p.name}</option>
              ))}
          </select>
        </label>
      ) : (
        <>
          <label>
            Name
            <input name="name" autoComplete="off" required />
            {(relationship === "wife" || relationship === "mother") && <small>Her name at birth, if you know it</small>}
          </label>
          <Choices legend="They are" name="life" options={living} />
        </>
      )}

      {!pick && (spouse || relationship === "mother") && (
        <label>
          Family they were born into
          <select name="family" value={family} onChange={(e) => setFamily(e.target.value)}>
            <option value="">Not known</option>
            {props.families.map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
            <option value="new">A family not listed here</option>
          </select>
        </label>
      )}
      {!pick && (spouse || relationship === "mother") && family === "new" && (
        <label>
          Name of that family
          <input name="surname" autoComplete="off" required />
        </label>
      )}

      {child && props.partners.length > 1 && (
        <Choices
          legend="Who is the other parent?"
          name="otherParent"
          options={[...props.partners.map((p) => ({ value: p.id, label: p.name })), { value: "none", label: "Someone else" }]}
        />
      )}

      {sharing.length > 0 && (
        <fieldset key={relationship}>
          <legend>Also the {parent ? relationship : gender === "male" ? "father" : "mother"} of</legend>
          {sharing.map((p) => (
            <label key={p.id} className="tick">
              <input type="checkbox" name="also" value={p.id} defaultChecked={parent || !props.partners.length} />
              {p.name}
            </label>
          ))}
        </fieldset>
      )}
    </ActionForm>
  );
}
