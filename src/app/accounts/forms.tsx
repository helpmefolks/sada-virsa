"use client";

import { useActionState, useState, useTransition } from "react";
import { ActionForm } from "@/components/action-form";
import { Picker } from "@/components/picker";
import type { Item } from "@/lib/find";
import { createAccount, deleteAccount, linkAccount, resetPassword, setAccountOn } from "./actions";

function Password({ value, name }: { value: string; name: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div role="status" className="password">
      <p>Temporary password for {name}. It is shown only now, so pass it on before you leave this page.</p>
      <code>{value}</code>
      <button
        type="button"
        className="link"
        onClick={() => navigator.clipboard.writeText(value).then(() => setCopied(true))}
      >
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

export function NewAccount({ people }: { people: Item[] }) {
  const [result, action, busy] = useActionState(createAccount, null);
  return (
    <form action={action} className="new-account">
      <label>
        Name
        <input name="name" autoComplete="off" required />
      </label>
      <label>
        Email
        <input name="email" type="email" autoComplete="off" required />
      </label>
      <Picker key={result?.password} name="person" label="This person in the tree" hint="Type a name, or leave empty" items={people} />
      <button className="button" disabled={busy}>Create account</button>
      {result?.error && <p role="alert" className="error">{result.error}</p>}
      {result?.password && <Password key={result.password} value={result.password} name={result.email!} />}
    </form>
  );
}

type Account = { id: string; name: string; email: string; off: boolean | null; personId: string; families: string[] };

// Lets the tree say "Your grandfather", and lets them edit that person's family
function PersonChoice({ account, people }: { account: Account; people: Item[] }) {
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  return (
    <div className="who">
      <Picker
        label="This person in the tree"
        items={[{ id: "", label: "Not chosen", always: true }, ...people]}
        start={account.personId}
        disabled={busy}
        pick={(id) => start(async () => setError((await linkAccount(account.id, id)).error ?? ""))}
      />
      {error && <p role="alert" className="error">{error}</p>}
    </div>
  );
}

function DeleteAccount({ account }: { account: Account }) {
  return (
    <ActionForm
      action={() => deleteAccount(account.id)}
      button="Delete"
      ask={`Delete the account of ${account.name}? They won’t be able to sign in again. The people, photos and events they added stay. This can’t be undone.`}
      quiet
    />
  );
}

export function AccountRow({ account, mine, people }: { account: Account; mine: boolean; people: Item[] }) {
  const [result, reset, busy] = useActionState(resetPassword.bind(null, account.id), null);
  const ask = (question: string) => (e: React.FormEvent) => {
    if (!confirm(question)) e.preventDefault();
  };
  return (
    <li className={account.off ? "off" : undefined}>
      <div>
        <b>{account.name}</b>
        <span>{account.email}</span>
        {account.families.length > 0 && <span>Looks after {new Intl.ListFormat("en-GB").format(account.families)}</span>}
      </div>
      {mine ? (
        <span>You</span>
      ) : (
        <>
          <form action={reset} onSubmit={ask(`Reset the password for ${account.name}? They will be signed out.`)}>
            <button className="link" disabled={busy}>Reset password</button>
          </form>
          <form
            action={setAccountOn.bind(null, account.id, !!account.off)}
            onSubmit={account.off ? undefined : ask(`Turn off the account of ${account.name}? They will be signed out.`)}
          >
            <button className="link">{account.off ? "Turn on" : "Turn off"}</button>
          </form>
          <DeleteAccount account={account} />
        </>
      )}
      <PersonChoice key={account.personId} account={account} people={people} />
      {result?.error && <p role="alert" className="error">{result.error}</p>}
      {result?.password && <Password key={result.password} value={result.password} name={account.name} />}
    </li>
  );
}
