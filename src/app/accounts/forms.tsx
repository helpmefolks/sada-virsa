"use client";

import { useState, useTransition } from "react";
import { ActionForm } from "@/components/action-form";
import { useT } from "@/components/language";
import { useSay } from "@/components/notices";
import { Picker } from "@/components/picker";
import type { Item } from "@/lib/find";
import { createAccount, deleteAccount, linkAccount, resetPassword, setAccountOn } from "./actions";

// Shown as it is typed, because the admin has to pass it on
function PasswordField({ label }: { label: string }) {
  const t = useT();
  return (
    <label>
      {label}
      <input name="password" minLength={8} maxLength={128} autoComplete="off" autoCapitalize="none" spellCheck={false} required />
      <small>{t("At least 8 characters")}</small>
    </label>
  );
}

export function NewAccount({ people }: { people: Item[] }) {
  const t = useT();
  const [made, setMade] = useState(0); // empties the form after each one
  return (
    <ActionForm key={made} action={createAccount} className="new-account" button={t("Create account")} said={t("Account created")} done={() => setMade(made + 1)}>
      <label>
        {t("Name")}
        <input name="name" autoComplete="off" required />
      </label>
      <label>
        {t("Email")}
        <input name="email" type="email" autoComplete="off" required />
      </label>
      <PasswordField label={t("Password")} />
      <Picker name="person" label={t("This person in the tree")} hint={t("Type a name, or leave empty")} items={people} />
    </ActionForm>
  );
}

type Account = { id: string; name: string; email: string; off: boolean | null; personId: string; families: string[] };

// Lets the tree say "Your grandfather", and lets them edit that person's family
function PersonChoice({ account, people }: { account: Account; people: Item[] }) {
  const t = useT();
  const say = useSay();
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const choose = (id: string) =>
    start(async () => {
      const { error } = await linkAccount(account.id, id);
      setError(error ?? "");
      if (!error) say(t("Saved"));
    });
  return (
    <div className="who">
      <Picker
        label={t("This person in the tree")}
        items={[{ id: "", label: t("Not chosen"), always: true }, ...people]}
        start={account.personId}
        disabled={busy}
        pick={choose}
      />
      {error && <p role="alert" className="error">{error}</p>}
    </div>
  );
}

function DeleteAccount({ account }: { account: Account }) {
  const t = useT();
  return (
    <ActionForm
      action={() => deleteAccount(account.id)}
      button={t("Delete")}
      ask={t("Delete the account of {name}? They won’t be able to sign in again. The people, photos and events they added stay. This can’t be undone.", { name: account.name })}
      quiet
    />
  );
}

export function AccountRow({ account, mine, people }: { account: Account; mine: boolean; people: Item[] }) {
  const t = useT();
  const [open, setOpen] = useState(false); // the box for a new password
  return (
    <li className={account.off ? "off" : undefined}>
      <div>
        <b>{account.name}</b>
        <span>{account.email}</span>
        {account.families.length > 0 && <span>{t("Looks after {names}", { names: account.families })}</span>}
      </div>
      {mine ? (
        <span>{t("You")}</span>
      ) : (
        <>
          <button type="button" className="link" aria-expanded={open} onClick={() => setOpen(!open)}>{t("Reset password")}</button>
          <ActionForm
            action={() => setAccountOn(account.id, !!account.off)}
            button={t(account.off ? "Turn on" : "Turn off")}
            ask={account.off ? undefined : t("Turn off the account of {name}? They will be signed out.", { name: account.name })}
            said={t(account.off ? "Account turned on" : "Account turned off")}
            quiet
          />
          <DeleteAccount account={account} />
        </>
      )}
      <PersonChoice key={account.personId} account={account} people={people} />
      {open && (
        <div className="new-password">
          <ActionForm action={resetPassword.bind(null, account.id)} button={t("Save password")} said={t("Password changed")} done={() => setOpen(false)}>
            <PasswordField label={t("New password for {name}", { name: account.name })} />
            <small>{t("They will be signed out everywhere. Tell them the new password.")}</small>
          </ActionForm>
        </div>
      )}
    </li>
  );
}
