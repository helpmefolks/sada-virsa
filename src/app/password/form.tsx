"use client";

import { useActionState } from "react";
import { useT } from "@/components/language";
import { changePassword } from "../actions";

export function PasswordForm() {
  const t = useT();
  const [result, action, busy] = useActionState(changePassword, null);
  return (
    <form action={action}>
      <label>
        {t("Current password")}
        <input name="current" type="password" autoComplete="current-password" required />
      </label>
      <label>
        {t("New password")}
        <input name="new" type="password" autoComplete="new-password" minLength={8} required />
        <small>{t("At least 8 characters")}</small>
      </label>
      <label>
        {t("New password again")}
        <input name="repeat" type="password" autoComplete="new-password" required />
      </label>
      {result?.error && <p role="alert" className="error">{result.error}</p>}
      {result?.done && <p role="status" className="done">{t("Password changed. Your other devices have been signed out.")}</p>}
      <button className="button" disabled={busy} aria-busy={busy}>{t("Change password")}</button>
    </form>
  );
}
