import { ActionForm } from "@/components/action-form";
import type { Family } from "@/lib/world";
import { addOwner, removeOwner } from "@/app/family/owner-actions";
import type { Can } from "./tree";

const list = new Intl.ListFormat("en-GB");

export function LookedAfter({ family, can }: { family: Family; can: Can }) {
  const names = can.owners[family.id] ?? [];
  if (names.length) return <p>Looked after by {list.format(names)}.</p>;
  return can.families.includes(family.id) ? <p>Nobody looks after this family yet.</p> : null;
}

export function ManageOwners({ family, can }: { family: Family; can: Can }) {
  const owners = can.care.owners[family.id] ?? [];
  const others = can.care.accounts.filter((a) => !a.off && !owners.some((o) => o.id === a.id));
  return (
    <>
      <h2 tabIndex={-1}>Who looks after the {family.surname} family?</h2>
      <p>Owners can edit this family and the people born into it. Everyone else can only look.</p>
      {!owners.length && (
        <p>Nobody yet. People born into this family can be edited by the family they married into. Once you add an owner here, only you and that owner can edit them.</p>
      )}
      <ul className="owners">
        {owners.map((o) => (
          <li key={o.id}>
            <span>{o.label}{o.off && <small> Account turned off</small>}</span>
            {can.care.admin && (
              <ActionForm action={() => removeOwner(family.id, o.id)} button="Remove" ask={`Remove ${o.label}? They will no longer be able to edit the ${family.surname} family.`} quiet />
            )}
          </li>
        ))}
      </ul>
      {others.length ? (
        <ActionForm key={owners.length} action={addOwner.bind(null, family.id)} button="Add owner">
          <label>
            Add an owner
            <select name="account" defaultValue="" required>
              <option value="" disabled>Choose an account</option>
              {others.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
            </select>
          </label>
          {!can.care.admin && <p>Only the admin can remove an owner later.</p>}
        </ActionForm>
      ) : (
        <p>Everyone with an account is already an owner.</p>
      )}
    </>
  );
}
