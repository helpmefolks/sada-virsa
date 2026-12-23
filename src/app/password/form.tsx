"use client";

import { useActionState } from "react";
import { changePassword } from "../actions";

export function PasswordForm() {
  const [result, action, busy] = useActionState(changePassword, null);
  return (
    <form action={action}>
      <label>
        Current password
        <input name="current" type="password" autoComplete="current-password" required />
      </label>
      <label>
        New password
        <input name="new" type="password" autoComplete="new-password" minLength={8} required />
        <small>At least 8 characters</small>
      </label>
      <label>
        New password again
        <input name="repeat" type="password" autoComplete="new-password" required />
      </label>
      {result?.error && <p role="alert" className="error">{result.error}</p>}
      {result?.done && <p role="status" className="done">Password changed. Your other devices have been signed out.</p>}
      <button className="button" disabled={busy}>Change password</button>
    </form>
  );
}
