"use client";

import { useState, useTransition } from "react";
import type { Result } from "@/lib/attempt";
import { useT } from "./language";
import { useAsk, useSay } from "./notices";

type Props = {
  action: (form: FormData) => Promise<Result>;
  button: string;
  done?: () => void;
  ask?: string; // a question to answer first
  said?: string | ((form: FormData) => string); // the note shown afterwards
  quiet?: boolean;
  className?: string;
  wait?: string; // shown on the button while a slow one runs
  children?: React.ReactNode;
};

// Shows what went wrong and keeps what was typed
export function ActionForm({ action, button, done, ask: question, said, quiet, className, wait, children }: Props) {
  const t = useT();
  const say = useSay();
  const [window, ask] = useAsk();
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    if (question && !(await ask(question, button))) return;
    const tell = () => say(typeof said === "function" ? said(form) : (said ?? t(question ? "Deleted" : "Saved")));
    start(async () => {
      const result = await action(form).catch((e): Result => {
        // The browser could not reach the site. Everything else is handled further up.
        if (e instanceof TypeError) return { error: t("Couldn’t reach the site. Check your connection and try again.") };
        // It worked and moves to another page
        if (/^NEXT_REDIRECT;(?!.*;\/login;)/.test(e?.digest)) tell();
        throw e;
      });
      start(() => {
        setError(result?.error ?? "");
        if (result?.error) return;
        tell();
        done?.();
      });
    });
  }
  return (
    <>
      {/* Off: no list of things typed before, from the browser */}
      <form onSubmit={submit} className={className} autoComplete="off">
        {children}
        {error && <p role="alert" className="error">{error}</p>}
        <button className={quiet ? "link" : "button"} disabled={busy} aria-busy={busy}>{busy && wait ? wait : button}</button>
      </form>
      {question && window}
    </>
  );
}
