"use client";

import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { Choices, living } from "@/components/fields";
import type { Result } from "@/lib/attempt";
import { lifespan } from "@/lib/dates";
import { type Graph, nameOf, type Person } from "@/lib/world";

type Props = { action: (form: FormData) => Promise<Result>; done: () => void; graph: Graph; person: Person; addTo: string[] };

export function RelativeForm({ action, done, graph, person, addTo }: Props) {
  const [relationship, setRelationship] = useState("");
  const [existing, setExisting] = useState(false);
  const [family, setFamily] = useState("");

  const name = nameOf(person);
  const parents = graph.parents(person.id);
  const partners = graph.marriages(person.id).map((m) => graph.partner(m, person.id));
  const parent = relationship === "father" || relationship === "mother";
  const spouse = relationship === "husband" || relationship === "wife";
  const child = relationship === "son" || relationship === "daughter";
  const pick = existing && (parent || spouse);
  const gender = relationship === "father" || relationship === "husband" ? "male" : "female";
  const sharing = parent && parents.length === 1 ? graph.withOneParent(parents[0].id, person.id) : spouse ? graph.withOneParent(person.id) : [];

  const missing = ["father", "mother"].filter((r) => !parents.some((p) => p.gender === (r === "father" ? "male" : "female")));
  const options = [
    ...(parents.length < 2 && person.homeFamilyId ? missing : []),
    ...(person.gender === "male" ? ["wife"] : person.gender === "female" ? ["husband"] : ["husband", "wife"]),
    "son",
    "daughter",
    ...(parents.length ? ["brother", "sister"] : []),
  ];
  const about = (p: Person) => [graph.family(p.homeFamilyId)?.surname, lifespan(p)].filter(Boolean).join(", ");

  return (
    <ActionForm action={action} button="Add to the tree" done={done}>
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
        {!person.homeFamilyId ? (
          <small>To add parents, first edit {name} and choose the family they were born into.</small>
        ) : (
          !parents.length && <small>To add a brother or sister, add a parent first.</small>
        )}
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
            {graph.people
              .filter((p) => p.id !== person.id && (!p.gender || p.gender === gender))
              .map((p) => (
                <option key={p.id} value={p.id}>{about(p) ? `${nameOf(p)} (${about(p)})` : nameOf(p)}</option>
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
            {graph.families.filter((f) => addTo.includes(f.id)).map((f) => (
              <option key={f.id} value={f.id}>{f.surname}</option>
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

      {child && partners.length > 1 && (
        <Choices
          legend="Who is the other parent?"
          name="otherParent"
          options={[...partners.map((p) => ({ value: p.id, label: nameOf(p) })), { value: "none", label: "Someone else" }]}
        />
      )}

      {sharing.length > 0 && (
        <fieldset key={relationship}>
          <legend>Also the {parent ? relationship : gender === "male" ? "father" : "mother"} of</legend>
          {sharing.map((p) => (
            <label key={p.id} className="tick">
              <input type="checkbox" name="also" value={p.id} defaultChecked={parent || !partners.length} />
              {nameOf(p)}
            </label>
          ))}
        </fieldset>
      )}
    </ActionForm>
  );
}
