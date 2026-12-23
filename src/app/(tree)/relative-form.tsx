"use client";

import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { useT } from "@/components/language";
import { Choices, living } from "@/components/fields";
import { Picker } from "@/components/picker";
import type { Result } from "@/lib/attempt";
import { familyItem, peopleItems } from "@/lib/find";
import type { Key } from "@/lib/language";
import { type Graph, nameOf, type Person } from "@/lib/world";

const labels: Record<string, Key> = { father: "Father", mother: "Mother", husband: "Husband", wife: "Wife", son: "Son", daughter: "Daughter", brother: "Brother", sister: "Sister" };

type Props = { action: (form: FormData) => Promise<Result>; done: () => void; graph: Graph; person: Person; addTo: string[] };

export function RelativeForm({ action, done, graph, person, addTo }: Props) {
  const t = useT();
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

  return (
    <ActionForm action={action} button={t("Add to the tree")} done={done}>
      <fieldset>
        <legend>{t("Who are they to {name}?", { name })}</legend>
        <div className="choices">
          {options.map((r) => (
            <label key={r}>
              <input type="radio" name="relationship" value={r} checked={relationship === r} onChange={() => setRelationship(r)} required />
              <span>{t(labels[r])}</span>
            </label>
          ))}
        </div>
        {!person.homeFamilyId ? (
          <small>{t("To add parents, first edit {name} and choose the family they were born into.", { name })}</small>
        ) : (
          !parents.length && <small>{t("To add a brother or sister, add a parent first.")}</small>
        )}
      </fieldset>

      {(parent || spouse) && (
        <fieldset>
          <legend>{t("Are they already on this site?")}</legend>
          <div className="choices">
            <label>
              <input type="radio" name="who" value="new" checked={!existing} onChange={() => setExisting(false)} />
              <span>{t("No, add them")}</span>
            </label>
            <label>
              <input type="radio" name="who" value="existing" checked={existing} onChange={() => setExisting(true)} />
              <span>{t("Yes, choose them")}</span>
            </label>
          </div>
        </fieldset>
      )}

      {pick ? (
        <Picker key={gender} name="existing" label={t("Person")} items={peopleItems(graph, t, graph.people.filter((p) => p.id !== person.id && (!p.gender || p.gender === gender)))} required />
      ) : (
        <>
          <label>
            {t("Name")}
            <input name="name" autoComplete="off" required />
            {(relationship === "wife" || relationship === "mother") && <small>{t("Her name at birth, if you know it")}</small>}
          </label>
          <Choices legend={t("They are")} name="life" options={living(t)} />
        </>
      )}

      {!pick && (spouse || relationship === "mother") && (
        <Picker
          name="family"
          label={t("Family they were born into")}
          hint={t("Type a surname")}
          start={family}
          pick={setFamily}
          items={[
            { id: "", label: t("Not known"), always: true },
            ...graph.families.filter((f) => addTo.includes(f.id)).map((f) => familyItem(f, t)),
            { id: "new", label: t("A family not listed here"), always: true },
          ]}
        />
      )}
      {!pick && (spouse || relationship === "mother") && family === "new" && (
        <label>
          {t("Name of that family")}
          <input name="surname" autoComplete="off" required />
        </label>
      )}

      {child && partners.length > 1 && (
        <Choices
          legend={t("Who is the other parent?")}
          name="otherParent"
          options={[...partners.map((p) => ({ value: p.id, label: nameOf(p) })), { value: "none", label: t("Someone else") }]}
        />
      )}

      {sharing.length > 0 && (
        <fieldset key={relationship}>
          <legend>{t((parent ? relationship === "father" : gender === "male") ? "Also the father of" : "Also the mother of")}</legend>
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
