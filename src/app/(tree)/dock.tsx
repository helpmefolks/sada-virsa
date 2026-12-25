"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { signOut } from "@/app/actions";
import { LanguageSwitch, useT } from "@/components/language";
import type { Graph } from "@/lib/world";
import { Finder } from "./finder";
import { Icon, type IconName } from "./icons";
import type { HrefOf } from "./chip";
import { go, plain } from "./shell";

type Props = { graph: Graph; admin: boolean; own: string | null; path: string; hrefOf: HrefOf };

// The same few places to go, always in sight: along the bottom on phones, at the top on computers
export function Dock({ graph, admin, own, path, hrefOf }: Props) {
  const t = useT();
  const place = (href: string, icon: IconName, label: string) => (
    <a href={href} aria-current={path === href ? "page" : undefined} onClick={(e) => plain(e) && go(href)}>
      <Icon name={icon} />
      <span>{label}</span>
    </a>
  );
  return (
    <div className={path === "/" ? "docks at-sea" : "docks"}>
      <LanguageSwitch />
      <nav className="dock" aria-label={t("Menu")}>
        {own && place(`/family/${own}`, "tree", t("My tree"))}
        {place("/", "families", t("Families"))}
        <Finder graph={graph} hrefOf={hrefOf} />
        {place("/help", "help", t("Help"))}
        <Menu admin={admin} some={graph.families.length > 0} />
      </nav>
    </div>
  );
}

function Menu({ admin, some }: { admin: boolean; some: boolean }) {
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
        {(admin || some) && <a href="/export" download>{t(admin ? "Download all data" : "Download my families")}</a>}
        <Link href="/password">{t("Change password")}</Link>
        <form action={signOut}>
          <button className="link">{t("Sign out")}</button>
        </form>
      </div>
    </details>
  );
}
