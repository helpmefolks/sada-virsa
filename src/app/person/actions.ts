"use server";

import { and, eq, isNull, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { event, family, familyOwner, parentChild, person } from "@/db/schema";
import { canAddTo, canEditPerson, requireUser } from "@/lib/access";
import { attempt, Refused, type Result } from "@/lib/attempt";
import { isBefore, readDate } from "@/lib/dates";
import { getFamily, getPerson, withOneParent } from "@/lib/people";
import { addPerson, choice, type Gender, linkParent, marry, removeMarriages, saveDate, text, type Tx } from "@/lib/save";

type User = Awaited<ReturnType<typeof requireUser>>;

const relationships = ["father", "mother", "husband", "wife", "son", "daughter", "brother", "sister"] as const;
const men = ["father", "husband", "son", "brother"];

async function allowed(personId: string) {
  const user = await requireUser();
  const found = await getPerson(personId);
  if (!found || !(await canEditPerson(user, personId))) throw new Refused("You can’t edit this person.");
  return { user, person: found };
}

async function checkFamily(user: User, familyId: string | null) {
  if (!familyId) return null;
  const found = await getFamily(familyId);
  if (!found) throw new Refused("That family no longer exists.");
  if (!(await canAddTo(user, familyId))) throw new Refused(`Only owners of the ${found.surname} family can add people born into it.`);
  return familyId;
}

// The birth family chosen on the form: not known, an existing one, or a new one
async function chosenFamily(tx: Tx, user: User, form: FormData) {
  const value = text(form, "family");
  if (value !== "new") return checkFamily(user, value || null);
  const surname = text(form, "surname");
  if (!surname) throw new Refused("Add the name of the new family.");
  const [made] = await tx.insert(family).values({ surname, createdBy: user.id }).returning({ id: family.id });
  if (user.role !== "admin") await tx.insert(familyOwner).values({ familyId: made.id, userId: user.id });
  return made.id;
}

export async function addRelative(personId: string, _: Result, form: FormData) {
  return attempt(async () => {
    const { user, person: from } = await allowed(personId);
    const relationship = choice(form, "relationship", relationships);
    if (!relationship) throw new Refused("Choose how they are related.");
    const gender: Gender = men.includes(relationship) ? "male" : "female";

    // Someone already on the site, for a parent, husband or wife
    const canPick = ["father", "mother", "husband", "wife"].includes(relationship);
    const picked = canPick && form.get("who") === "existing" ? await getPerson(text(form, "existing")) : null;
    if (canPick && form.get("who") === "existing") {
      if (!picked) throw new Refused("Choose a person.");
      if (picked.id === from.id) throw new Refused("Choose someone else.");
      if (picked.gender && picked.gender !== gender) throw new Refused(`${picked.name} can’t be a ${relationship}.`);
    }

    // Others who share this new parent: brothers and sisters, or children who have only one parent so far
    const also = form.getAll("also").map(String);
    const mayShare = async (parentIds: string[], except?: string) => {
      const valid = (await withOneParent(parentIds, except)).filter((p) => also.includes(p.id));
      for (const p of valid) if (!(await canEditPerson(user, p.id))) throw new Refused(`You can’t edit ${p.name}.`);
      return valid.map((p) => p.id);
    };

    await db.transaction(async (tx) => {
      if (relationship === "father" || relationship === "mother") {
        if (from.parents.length >= 2) throw new Refused(`${from.name} already has two parents.`);
        if (from.parents.some((p) => p.gender === gender)) throw new Refused(`${from.name} already has a ${relationship}.`);
        const [other] = from.parents;
        const shared = other ? await mayShare([other.id], from.id) : [];
        // Children belong to their father's family, so a new father does too
        const home = async () => (relationship === "father" ? checkFamily(user, from.homeFamilyId) : chosenFamily(tx, user, form));
        const parentId = picked?.id ?? (await addPerson(tx, user.id, form, gender, await home()));
        for (const childId of [from.id, ...shared]) await linkParent(tx, user.id, parentId, childId);
        if (other) await marry(tx, user.id, other.id, parentId);
      } else if (relationship === "husband" || relationship === "wife") {
        const shared = await mayShare([from.id]);
        const partnerId = picked?.id ?? (await addPerson(tx, user.id, form, gender, await chosenFamily(tx, user, form)));
        if (!(await marry(tx, user.id, from.id, partnerId))) throw new Refused("They are already married.");
        for (const childId of shared) await linkParent(tx, user.id, partnerId, childId);
      } else if (relationship === "son" || relationship === "daughter") {
        const partners = from.marriages.flatMap((m) => m.partner ?? []);
        const value = text(form, "otherParent");
        const other = partners.find((p) => p.id === value) ?? (partners.length === 1 && value !== "none" ? partners[0] : null);
        if (!other && partners.length > 1 && value !== "none") throw new Refused("Choose the other parent.");
        const father = [from, other].find((p) => p?.gender === "male");
        const home = father?.homeFamilyId ?? from.homeFamilyId ?? other?.homeFamilyId ?? null;
        const childId = await addPerson(tx, user.id, form, gender, await checkFamily(user, home));
        for (const p of [from, other]) if (p) await linkParent(tx, user.id, p.id, childId);
      } else {
        if (!from.parents.length) throw new Refused(`Add a parent of ${from.name} first, so the app knows who they share.`);
        const siblingId = await addPerson(tx, user.id, form, gender, await checkFamily(user, from.homeFamilyId));
        for (const p of from.parents) await linkParent(tx, user.id, p.id, siblingId);
      }
    });
    revalidatePath("/", "layout");
    redirect(`/person/${from.id}`);
  });
}

export async function updatePerson(personId: string, _: Result, form: FormData) {
  return attempt(async () => {
    const { user, person: before } = await allowed(personId);
    const birthName = text(form, "name");
    if (!birthName) throw new Refused("Add a name.");
    const birth = readDate(form, "birth");
    const death = readDate(form, "death");
    if (birth && death && isBefore(death, birth)) throw new Refused("They can’t have died before they were born.");
    const order = text(form, "order");
    if (order && !/^[1-9]\d?$/.test(order)) throw new Refused("Order among brothers and sisters should be a number, such as 2.");
    const homeFamilyId = text(form, "family") || null;
    if (homeFamilyId !== before.homeFamilyId) await checkFamily(user, homeFamilyId);

    await db.transaction(async (tx) => {
      await tx
        .update(person)
        .set({
          birthName,
          currentName: text(form, "currentName") || null,
          nickname: text(form, "nickname") || null,
          gender: choice(form, "gender", ["male", "female", "other"]),
          lifeStatus: death ? "deceased" : (choice(form, "life", ["living", "deceased", "unknown"]) ?? before.lifeStatus),
          birthOrder: order ? Number(order) : null,
          bio: text(form, "bio") || null,
          homeFamilyId,
        })
        .where(eq(person.id, personId));
      await saveDate(tx, user.id, { personId }, "birth", birth);
      await saveDate(tx, user.id, { personId }, "death", death);
    });
    revalidatePath("/", "layout");
    redirect(`/person/${personId}`);
  });
}

// For fixing a wrong parent. Both people stay.
export async function unlinkParent(personId: string, parentId: string, _: Result) {
  return attempt(async () => {
    await allowed(personId);
    await db
      .update(parentChild)
      .set({ deletedAt: new Date() })
      .where(and(eq(parentChild.childId, personId), eq(parentChild.parentId, parentId), isNull(parentChild.deletedAt)));
    revalidatePath("/", "layout");
  });
}

export async function deletePerson(personId: string, _: Result) {
  return attempt(async () => {
    const { person: found } = await allowed(personId);
    if (found.children.length) throw new Refused(`${found.name} still has children in the tree.`);
    const gone = { deletedAt: new Date() };
    await db.transaction(async (tx) => {
      await removeMarriages(tx, found.marriages.map((m) => m.id));
      await tx.update(event).set(gone).where(and(eq(event.personId, personId), isNull(event.deletedAt)));
      const links = or(eq(parentChild.childId, personId), eq(parentChild.parentId, personId));
      await tx.update(parentChild).set(gone).where(and(links, isNull(parentChild.deletedAt)));
      await tx.update(person).set(gone).where(eq(person.id, personId));
    });
    revalidatePath("/", "layout");
    redirect(found.homeFamilyId ? `/family/${found.homeFamilyId}` : "/");
  });
}
