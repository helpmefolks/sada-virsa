"use server";

import { and, eq, inArray, isNull, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { event, family, familyOwner, marriage, media, parentChild, person, source } from "@/db/schema";
import { requireRights, type Rights } from "@/lib/access";
import { attempt, Refused } from "@/lib/attempt";
import { isBefore, readDate } from "@/lib/dates";
import { addPerson, choice, type Gender, keepInTrees, linkParent, marry, removeMarriages, saveMoment, savePlace, text, type Tx } from "@/lib/save";
import { nameOf } from "@/lib/world";

const relationships = ["father", "mother", "husband", "wife", "son", "daughter", "brother", "sister"] as const;
const men = ["father", "husband", "son", "brother"];

async function allowed(personId: string) {
  const rights = await requireRights();
  const person = rights.graph.person(personId);
  if (!person || !rights.editPerson(personId)) throw new Refused("You can’t edit this person.");
  return { ...rights, rights, person };
}

function checkFamily(rights: Rights, familyId: string | null) {
  if (!familyId) return null;
  const found = rights.graph.family(familyId);
  if (!found) throw new Refused("That family no longer exists.");
  if (!rights.addTo(familyId)) throw new Refused("Only owners of the {surname} family can add people born into it.", { surname: found.surname });
  return familyId;
}

// The birth family chosen on the form: not known, an existing one, or a new one
async function chosenFamily(tx: Tx, rights: Rights, form: FormData) {
  const value = text(form, "family");
  if (value !== "new") return checkFamily(rights, value || null);
  const surname = text(form, "surname");
  if (!surname) throw new Refused("Add the name of the new family.");
  const [made] = await tx.insert(family).values({ surname, createdBy: rights.user.id }).returning({ id: family.id });
  if (!rights.admin) await tx.insert(familyOwner).values({ familyId: made.id, userId: rights.user.id });
  return made.id;
}

export async function addRelative(personId: string, form: FormData) {
  return attempt(async () => {
    const { user, rights, graph, person: from } = await allowed(personId);
    const parents = graph.parents(from.id);
    const relationship = choice(form, "relationship", relationships);
    if (!relationship) throw new Refused("Choose how they are related.");
    const gender: Gender = men.includes(relationship) ? "male" : "female";

    // Someone already on the site, for a parent, husband or wife
    const canPick = ["father", "mother", "husband", "wife"].includes(relationship);
    const picked = canPick && form.get("who") === "existing" ? graph.person(text(form, "existing")) : undefined;
    if (canPick && form.get("who") === "existing") {
      if (!picked) throw new Refused("Choose a person.");
      if (picked.id === from.id) throw new Refused("Choose someone else.");
      if (picked.gender && picked.gender !== gender) throw new Refused("{name} can’t be a {relationship}.", { name: nameOf(picked), relationship: { word: relationship } });
    }

    // Others who share this new parent: brothers and sisters, or children who have only one parent so far
    const also = form.getAll("also").map(String);
    const mayShare = (parentId: string, except?: string) => {
      const valid = graph.withOneParent(parentId, except).filter((p) => also.includes(p.id));
      for (const p of valid) if (!rights.editPerson(p.id)) throw new Refused("You can’t edit {name}.", { name: nameOf(p) });
      return valid.map((p) => p.id);
    };

    await db.transaction(async (tx) => {
      if (relationship === "father" || relationship === "mother") {
        if (!from.homeFamilyId) throw new Refused("First choose the family {name} was born into, so their parents have a tree to stand in.", { name: nameOf(from) });
        if (parents.length >= 2) throw new Refused("{name} already has two parents.", { name: nameOf(from) });
        if (parents.some((p) => p.gender === gender)) throw new Refused(relationship === "father" ? "{name} already has a father." : "{name} already has a mother.", { name: nameOf(from) });
        const [other] = parents;
        const shared = other ? mayShare(other.id, from.id) : [];
        // Children belong to their father's family, so a new father does too
        const home = async () => (relationship === "father" ? checkFamily(rights, from.homeFamilyId) : chosenFamily(tx, rights, form));
        const parentId = picked?.id ?? (await addPerson(tx, user.id, form, gender, await home()));
        for (const childId of [from.id, ...shared]) await linkParent(tx, user.id, parentId, childId);
        if (other) await marry(tx, user.id, other.id, parentId);
      } else if (relationship === "husband" || relationship === "wife") {
        const shared = mayShare(from.id);
        const partnerId = picked?.id ?? (await addPerson(tx, user.id, form, gender, await chosenFamily(tx, rights, form)));
        if (!(await marry(tx, user.id, from.id, partnerId))) throw new Refused("They are already married.");
        for (const childId of shared) await linkParent(tx, user.id, partnerId, childId);
      } else if (relationship === "son" || relationship === "daughter") {
        const partners = graph.marriages(from.id).map((m) => graph.partner(m, from.id));
        const value = text(form, "otherParent");
        const other = partners.find((p) => p.id === value) ?? (partners.length === 1 && value !== "none" ? partners[0] : null);
        if (!other && partners.length > 1 && value !== "none") throw new Refused("Choose the other parent.");
        const father = [from, other].find((p) => p?.gender === "male");
        const home = father?.homeFamilyId ?? from.homeFamilyId ?? other?.homeFamilyId ?? null;
        const childId = await addPerson(tx, user.id, form, gender, checkFamily(rights, home));
        for (const p of [from, other]) if (p) await linkParent(tx, user.id, p.id, childId);
      } else {
        if (!parents.length) throw new Refused("Add a parent of {name} first, so the app knows who they share.", { name: nameOf(from) });
        const siblingId = await addPerson(tx, user.id, form, gender, checkFamily(rights, from.homeFamilyId));
        for (const p of parents) await linkParent(tx, user.id, p.id, siblingId);
      }
    });
    revalidatePath("/", "layout");
  });
}

export async function updatePerson(personId: string, form: FormData) {
  return attempt(async () => {
    const { user, rights, world, person: before } = await allowed(personId);
    const birthName = text(form, "name");
    if (!birthName) throw new Refused("Add a name.");
    const birth = readDate(form, "birth");
    const death = readDate(form, "death");
    if (birth && death && isBefore(death, birth)) throw new Refused("These dates don’t fit together. The last one is before they were born.");
    const order = text(form, "order");
    if (order && !/^[1-9]\d?$/.test(order)) throw new Refused("Order among brothers and sisters should be a number, such as 2.");
    const gender = choice(form, "gender", ["male", "female", "other"]);
    const avatar = text(form, "avatar");
    if (avatar && !/^\d{1,2}$/.test(avatar)) throw new Refused("Choose one of the faces.");
    const homeFamilyId = text(form, "family") || null;
    if (homeFamilyId !== before.homeFamilyId) {
      checkFamily(rights, homeFamilyId);
      keepInTrees(world, { ...world, people: world.people.map((p) => (p.id === personId ? { ...p, homeFamilyId } : p)) });
    }

    await db.transaction(async (tx) => {
      await tx
        .update(person)
        .set({
          birthName,
          currentName: text(form, "currentName") || null,
          nickname: text(form, "nickname") || null,
          gender,
          avatar: avatar && (gender === "male" || gender === "female") ? Number(avatar) : null,
          lifeStatus: death || text(form, "death-place") ? "deceased" : (choice(form, "life", ["living", "deceased", "unknown"]) ?? before.lifeStatus),
          birthOrder: order ? Number(order) : null,
          bio: text(form, "bio") || null,
          homeFamilyId,
        })
        .where(eq(person.id, personId));
      await saveMoment(tx, user.id, { personId }, "birth", birth, await savePlace(tx, user, form, "birth-place"));
      await saveMoment(tx, user.id, { personId }, "death", death, await savePlace(tx, user, form, "death-place"));
    });
    revalidatePath("/", "layout");
  });
}

// For fixing a wrong parent. Both people stay.
export async function unlinkParent(personId: string, parentId: string) {
  return attempt(async () => {
    const { world } = await allowed(personId);
    keepInTrees(world, { ...world, links: world.links.filter((l) => l.childId !== personId || l.parentId !== parentId) });
    await db
      .update(parentChild)
      .set({ deletedAt: new Date() })
      .where(and(eq(parentChild.childId, personId), eq(parentChild.parentId, parentId), isNull(parentChild.deletedAt)));
    revalidatePath("/", "layout");
  });
}

// Whether this person can go: nobody may lose their only parent or be left outside every tree
async function leaving(personId: string) {
  const rights = await allowed(personId);
  const { world, graph, person: found } = rights;
  if (graph.children(personId).length) throw new Refused("{name} still has children in the tree.", { name: nameOf(found) });
  const marriages = graph.marriages(personId).map((m) => m.id);
  keepInTrees(world, {
    ...world,
    people: world.people.filter((p) => p.id !== personId),
    marriages: world.marriages.filter((m) => !marriages.includes(m.id)),
    links: world.links.filter((l) => l.childId !== personId),
  });
  return { ...rights, marriages };
}

// Hides them. Their record stays in the database.
export async function removePerson(personId: string) {
  return attempt(async () => {
    const { marriages } = await leaving(personId);
    const gone = { deletedAt: new Date() };
    await db.transaction(async (tx) => {
      await removeMarriages(tx, marriages);
      await tx.update(event).set(gone).where(and(eq(event.personId, personId), isNull(event.deletedAt)));
      const links = or(eq(parentChild.childId, personId), eq(parentChild.parentId, personId));
      await tx.update(parentChild).set(gone).where(and(links, isNull(parentChild.deletedAt)));
      await tx.update(person).set(gone).where(eq(person.id, personId));
    });
    revalidatePath("/", "layout");
  });
}

// Erases them and everything that is only about them, hidden rows too. Photos and stories stay, without their name.
export async function erasePerson(personId: string, form: FormData) {
  return attempt(async () => {
    if (!(await requireRights()).admin) throw new Refused("Only the admin can delete someone permanently.");
    const { person: found } = await leaving(personId);
    const same = (name: string) => name.normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();
    if (same(text(form, "confirm")) !== same(nameOf(found))) throw new Refused("Type {name} to confirm.", { name: nameOf(found) });
    await db.transaction(async (tx) => {
      const theirs = await tx.select({ id: marriage.id }).from(marriage).where(or(eq(marriage.partner1Id, personId), eq(marriage.partner2Id, personId)));
      const weddings = theirs.map((m) => m.id);
      const about = or(eq(event.personId, personId), inArray(event.marriageId, weddings));
      const events = (await tx.select({ id: event.id }).from(event).where(about)).map((e) => e.id);
      await tx.update(media).set({ eventId: null }).where(inArray(media.eventId, events));
      await tx.delete(source).where(inArray(source.recordId, [personId, ...weddings, ...events]));
      await tx.delete(event).where(inArray(event.id, events));
      await tx.delete(marriage).where(inArray(marriage.id, weddings));
      await tx.delete(parentChild).where(or(eq(parentChild.childId, personId), eq(parentChild.parentId, personId)));
      await tx.delete(person).where(eq(person.id, personId)); // also takes them off photos and stories
    });
    revalidatePath("/", "layout");
  });
}
