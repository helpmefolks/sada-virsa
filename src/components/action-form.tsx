"use client";

import { useState, useTransition } from "react";
import type { Result } from "@/lib/attempt";
import { useT } from "./language";

type Props = {
  action: (form: FormData) => Promise<Result>;
  button: string;
  done?: () => void;
  ask?: string;
  quiet?: boolean;
  wait?: string; // shown on the button while a slow one runs
  children?: React.ReactNode;
};

// Shows what went wrong and keeps what was typed
export function ActionForm({ action, button, done, ask, quiet, wait, children }: Props) {
  const t = useT();
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (ask && !confirm(ask)) return;
    const form = new FormData(e.currentTarget);
    start(async () => {
      const result = await action(form).catch((e): Result => {
        // The browser could not reach the site. Everything else is handled further up.
        if (e instanceof TypeError) return { error: t("Couldn’t reach the site. Check your connection and try again.") };
        throw e;
      });
      start(() => {
        setError(result?.error ?? "");
        if (!result?.error) done?.();
      });
    });
  }
  return (
    // Off: no list of things typed before, from the browser
    <form onSubmit={submit} autoComplete="off">
      {children}
      {error && <p role="alert" className="error">{error}</p>}
      <button className={quiet ? "link" : "button"} disabled={busy}>{busy && wait ? wait : button}</button>
    </form>
  );
}
