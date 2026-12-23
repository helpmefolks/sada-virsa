"use client";

import { createAuthClient } from "better-auth/react";
import { useState } from "react";

const { signIn } = createAuthClient();

export function LoginForm() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    const { error } = await signIn.email({ email: String(form.get("email")), password: String(form.get("password")) });
    if (!error) return location.assign("/");
    setBusy(false);
    setError(
      error.status === 401
        ? "That email and password don’t match."
        : error.status === 429
          ? "Too many tries. Wait a few seconds, then try again."
          : error.message || "Could not sign in. Check your connection and try again.",
    );
  }

  return (
    <form method="post" onSubmit={submit}>
      <label>
        Email
        <input name="email" type="email" autoComplete="username" required />
      </label>
      <label>
        Password
        <input name="password" type="password" autoComplete="current-password" required />
      </label>
      {error && <p role="alert" className="error">{error}</p>}
      <button className="button" disabled={busy}>{busy ? "Signing in" : "Sign in"}</button>
    </form>
  );
}
