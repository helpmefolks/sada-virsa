"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { signOut } from "@/app/actions";
import { LanguageSwitch, useT } from "@/components/language";
import { type LooseDate, showDate } from "@/lib/dates";
import type { Graph } from "@/lib/world";
import { Finder } from "./finder";
import { Icon, type IconName } from "./icons";
import type { HrefOf } from "./chip";
import { go, plain } from "./shell";
import { putAway, useAway } from "./today";

export type Saved = { by: string; on: LooseDate };
type Props = { graph: Graph; admin: boolean; own: string | null; path: string; hrefOf: HrefOf; saved?: Saved };

// The same few places to go: at the top on computers, and along the bottom on phones, where an arrow puts them away
export function Dock({ graph, admin, own, path, hrefOf, saved }: Props) {
  const t = useT();
  const away = useAway();
  const place = (href: string, icon: IconName, label: string) => (
    <a href={href} aria-current={path === href ? "page" : undefined} onClick={(e) => plain(e) && go(href)}>
      <Icon name={icon} />
      <span>{label}</span>
    </a>
  );
  return (
    <div className={`docks${path === "/" ? " at-sea" : ""}${away ? " away" : ""}`}>
      <LanguageSwitch />
      <button type="button" className="fold" aria-expanded={!away} aria-controls="dock" aria-label={t(away ? "Show the bar" : "Hide the bar")} onClick={() => putAway(!away)}>
        <svg viewBox="0 0 24 12" aria-hidden="true"><path d="M5 3L12 9L19 3" /></svg>
        {away && t("Menu")}
      </button>
      <nav id="dock" className="dock" aria-label={t("Menu")}>
        {own && place(`/family/${own}`, "tree", t("My tree"))}
        {place("/", "families", t("Families"))}
        <Finder graph={graph} hrefOf={hrefOf} />
        {place("/help", "help", t("Help"))}
        <Menu admin={admin} some={graph.families.length > 0} saved={saved} />
      </nav>
    </div>
  );
}

function Menu({ admin, some, saved }: { admin: boolean; some: boolean; saved?: Saved }) {
  const t = useT();
  const box = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current!.contains(e.target as Node)) box.current!.open = false;
    };
    addEventListener("pointerdown", close);
    addEventListener("keydown", close);
    return () => {
      removeEventListener("pointerdown", close);
      removeEventListener("keydown", close);
    };
  }, []);
  return (
    <details ref={box} className="menu">
      <summary>
        <Icon name="menu" />
        <span>{t("Menu")}</span>
      </summary>
      <div>
        <LanguageSwitch />
        {admin && <Link href="/family/new">{t("Add a family")}</Link>}
        {admin && <Link href="/accounts">{t("Accounts")}</Link>}
        {admin && <Link href="/changes">{t("What changed")}</Link>}
        {!saved && (admin || some) && <a href="/export" download>{t(admin ? "Download all data" : "Download my families")}</a>}
        {saved ? <p>{t("Saved by {name} on {date}", { name: saved.by, date: showDate(saved.on, t) })}</p> : (
          <>
            {some && <a href="/export?website" download>{t("Save as website")}</a>}
            <Link href="/password">{t("Change password")}</Link>
            <form action={signOut}>
              <button className="link">{t("Sign out")}</button>
            </form>
          </>
        )}
      </div>
    </details>
  );
}
