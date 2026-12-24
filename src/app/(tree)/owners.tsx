import { ActionForm } from "@/components/action-form";
import { useT } from "@/components/language";
import { Picker } from "@/components/picker";
import type { Family } from "@/lib/world";
import { addOwner, removeOwner } from "@/app/family/owner-actions";
import type { Can } from "./tree";

export function LookedAfter({ family, can }: { family: Family; can: Can }) {
  const t = useT();
  const names = can.owners[family.id] ?? [];
  if (names.length) return <p>{t("Looked after by {names}.", { names })}</p>;
  return can.families.includes(family.id) ? <p>{t("Nobody looks after this family yet.")}</p> : null;
}

export function ManageOwners({ family, can }: { family: Family; can: Can }) {
  const t = useT();
  const owners = can.care.owners[family.id] ?? [];
  const others = can.care.accounts.filter((a) => !a.off && !owners.some((o) => o.id === a.id));
  return (
    <>
      <h2 tabIndex={-1}>{t("Who looks after the {surname} family?", { surname: family.surname })}</h2>
      <p>{t("Owners can edit this family and the people born into it. Everyone else can only look.")}</p>
      {!owners.length && (
        <p>{t("Nobody yet. People born into this family can be edited by the family they married into. Once you add an owner here, only you and that owner can edit them.")}</p>
      )}
      <ul className="owners">
        {owners.map((o) => (
          <li key={o.id}>
            <span>{o.label}{o.off && <small> {t("Account turned off")}</small>}</span>
            {can.care.admin && (
              <ActionForm action={() => removeOwner(family.id, o.id)} button={t("Remove")} said={t("Removed")} ask={t("Remove {name}? They will no longer be able to edit the {surname} family.", { name: o.label, surname: family.surname })} quiet />
            )}
          </li>
        ))}
      </ul>
      {others.length ? (
        <ActionForm key={owners.length} action={addOwner.bind(null, family.id)} button={t("Add owner")}>
          <Picker name="account" label={t("Add an owner")} hint={t("Type the name of an account")} items={others} required />
          {!can.care.admin && <p>{t("Only the admin can remove an owner later.")}</p>}
        </ActionForm>
      ) : (
        <p>{t("Everyone with an account is already an owner.")}</p>
      )}
    </>
  );
}
