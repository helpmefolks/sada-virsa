"use client";

import { useState } from "react";
import { useT } from "@/components/language";

export function LoginForm() {
  const t = useT();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    const answer = await fetch("/api/auth/sign-in/email", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: form.get("email"), password: form.get("password") }),
    }).catch(() => null);
    if (answer?.ok) return location.assign("/");
    const { code, message } = (await answer?.json().catch(() => null)) ?? {};
    setBusy(false);
    setError(
      answer?.status === 401
        ? t("That email and password don’t match.")
        : answer?.status === 429
          ? t("Too many tries. Wait a few seconds, then try again.")
          : code === "BANNED_USER"
            ? t("This account is turned off. Ask the person who gave it to you.")
            : message || t("Could not sign in. Check your connection and try again."),
    );
  }

  return (
    <form method="post" onSubmit={submit}>
      <label>
        {t("Email")}
        <input name="email" type="email" autoComplete="username" required />
      </label>
      <div className="secret">
        <label>
          {t("Password")}
          <input name="password" type={shown ? "text" : "password"} autoComplete="current-password" autoCapitalize="none" autoCorrect="off" spellCheck={false} required />
        </label>
        <button type="button" aria-label={t(shown ? "Hide password" : "Show password")} onClick={() => setShown(!shown)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M2.5 12C5 7.5 8.3 5.5 12 5.500S19 7.5 21.5 12C19 16.5 15.7 18.5 12 18.500S5 16.5 2.5 12zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z" />
            {shown && <path d="M4.5 20L19.5 4" />}
          </svg>
        </button>
      </div>
      {error && <p role="alert" className="error">{error}</p>}
      <button className="button" disabled={busy} aria-busy={busy}>{t(busy ? "Signing in" : "Sign in")}</button>
    </form>
  );
}
