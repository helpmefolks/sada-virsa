"use client";

import { useState } from "react";
import { useT } from "@/components/language";
import { yearOf } from "@/lib/dates";
import { type Graph, nameOf, type Person } from "@/lib/world";

// The young photo they chose, and the one they have now, if there are two different ones
export function bothPhotos(person: Person, graph: Graph) {
  const [young, now] = [graph.photo(person.youngId), graph.photo(person.photoId)];
  return young && now && young.id !== now.id ? { young, now } : null;
}

// Pull the line across to see someone young on one side and as they are now on the other
export function ThenNow({ person, graph }: { person: Person; graph: Graph }) {
  const t = useT();
  const [at, setAt] = useState(50);
  const both = bothPhotos(person, graph);
  if (!both) return null;
  const name = nameOf(person);
  return (
    <figure className="then-now" style={{ "--at": `${at}%` } as React.CSSProperties}>
      <img src={both.now.large} alt={t("Photo of {names}", { names: name })} />
      <img src={both.young.large} alt={t("{name} when young", { name })} />
      <span className="line" aria-hidden="true" />
      <input type="range" min="0" max="100" value={at} onChange={(e) => setAt(Number(e.target.value))} aria-label={t("Then and now")} aria-valuetext={`${t("Then")} ${at}%`} />
      <figcaption>
        <span>{t("Then")}{both.young.date && `, ${yearOf(both.young.date, t)}`}</span>
        <span>{t(person.lifeStatus === "living" ? "Now" : "Later")}{both.now.date && `, ${yearOf(both.now.date, t)}`}</span>
      </figcaption>
    </figure>
  );
}
