"use client";

import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { useT } from "@/components/language";
import { Choices, living } from "@/components/fields";
import { Picker } from "@/components/picker";
import type { Result } from "@/lib/attempt";
import { peopleItems } from "@/lib/find";
import type { Key } from "@/lib/language";
import { type Graph, nameOf, type Person } from "@/lib/world";
import { petals } from "./petals";
import { HomeField } from "./home-field";

const labels: Record<string, Key> = { father: "Father", mother: "Mother", husband: "Husband", wife: "Wife", son: "Son", daughter: "Daughter", brother: "Brother", sister: "Sister" };

type Props = { action: (form: FormData) => Promise<Result>; done: () => void; graph: Graph; person: Person; addTo: string[]; admin: boolean };

export function RelativeForm({ action, done, graph, person, addTo, admin }: Props) {
  const t = useT();
  const [relationship, setRelationship] = useState("");
  const [existing, setExisting] = useState(false);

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

  // One question at a time: first who they are, then everything about them
  if (!relationship)
    return (
      <section className="who-first">
        <h3>{t("Who are they to {name}?", { name })}</h3>
        <div className="kinds">
          {options.map((r) => (
            <button key={r} type="button" onClick={() => setRelationship(r)}>
              {t(labels[r])}
              {(r === "wife" || r === "husband") && <small>{t("This adds the marriage")}</small>}
            </button>
          ))}
        </div>
        {!person.homeFamilyId ? (
          <small>{t("To add parents, first edit {name} and choose the family they were born into.", { name })}</small>
        ) : (
          !parents.length && <small>{t("To add a brother or sister, add a parent first.")}</small>
        )}
      </section>
    );

  return (
    <ActionForm action={action} button={t("Add to the tree")} said={(form) => (form.has("name") ? t("{name} is now in the tree", { name: String(form.get("name")) }) : t("Saved"))} done={() => {
      if (!pick) petals();
      done();
    }}>
      <input type="hidden" name="relationship" value={relationship} />
      <p className="chosen">
        <b>{t("{word} of {name}", { word: { word: labels[relationship] }, name })}</b>
        <button type="button" className="link" onClick={() => {
          setRelationship("");
          setExisting(false);
        }}>{t("Change")}</button>
      </p>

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
        <>
          <Picker key={gender} name="existing" label={t("Person")} items={peopleItems(graph, t, graph.people.filter((p) => p.id !== person.id && (!p.gender || p.gender === gender)))} required />
          {!admin && <small>{t("Can’t find them? They may be in a family you can’t see. Ask the person who runs this site.")}</small>}
        </>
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

      {!pick && (spouse || relationship === "mother") && <HomeField admin={admin} families={graph.families.filter((f) => addTo.includes(f.id))} />}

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
