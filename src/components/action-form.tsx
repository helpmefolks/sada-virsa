"use client";

import { startTransition, useActionState } from "react";
import type { Result } from "@/lib/attempt";

type Props = {
  action: (before: Result, form: FormData) => Promise<Result>;
  button: string;
  ask?: string;
  quiet?: boolean;
  children?: React.ReactNode;
};

// Shows what went wrong and keeps what was typed
export function ActionForm({ action, button, ask, quiet, children }: Props) {
  const [result, send, busy] = useActionState(action, null);
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (ask && !confirm(ask)) return;
    const form = new FormData(e.currentTarget);
    startTransition(() => send(form));
  }
  return (
    <form onSubmit={submit}>
      {children}
      {result?.error && <p role="alert" className="error">{result.error}</p>}
      <button className={quiet ? "link" : undefined} disabled={busy}>{button}</button>
    </form>
  );
}
