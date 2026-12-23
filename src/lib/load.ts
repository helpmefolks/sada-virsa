// The one place that reads family data. Deleted rows are always left out.
import { and, asc, eq, isNull, notInArray, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { cache } from "react";
import { db } from "@/db";
import { event, family, familyOwner, marriage, media, mediaPerson, parentChild, person, place, story, storyPerson, user } from "@/db/schema";
import type { LooseDate, Precision } from "./dates";
import { photoLinks } from "./files";
import { connect, type World } from "./world";

const birth = alias(event, "birth");
const death = alias(event, "death");
const loose = (date: string | null, precision: Precision | null): LooseDate | null =>
  date && precision ? { date, precision } : null;

export const load = cache(async () => {
  const [families, rows, marriages, links, owners, places, events, pictures, inPhotos, stories, inStories] = await Promise.all([
    db
      .select({ id: family.id, surname: family.surname, origin: family.origin, landscape: family.landscape })
      .from(family)
      .where(isNull(family.deletedAt))
      .orderBy(asc(family.surname)),
    db
      .select({ person, bd: birth.startDate, bp: birth.datePrecision, bl: birth.placeId, dd: death.startDate, dp: death.datePrecision, dl: death.placeId })
      .from(person)
      .leftJoin(birth, and(eq(birth.personId, person.id), eq(birth.type, "birth"), isNull(birth.deletedAt)))
      .leftJoin(death, and(eq(death.personId, person.id), eq(death.type, "death"), isNull(death.deletedAt)))
      .where(isNull(person.deletedAt))
      .orderBy(sql`${birth.startDate} nulls last`, asc(person.birthName), asc(person.id)),
    db
      .select({ id: marriage.id, a: marriage.partner1Id, b: marriage.partner2Id, status: marriage.status, date: event.startDate, precision: event.datePrecision, placeId: event.placeId })
      .from(marriage)
      .leftJoin(event, and(eq(event.marriageId, marriage.id), eq(event.type, "marriage"), isNull(event.deletedAt)))
      .where(isNull(marriage.deletedAt))
      .orderBy(sql`${event.startDate} nulls last`, asc(marriage.createdAt), asc(marriage.id)),
    db
      .select({ parentId: parentChild.parentId, childId: parentChild.childId })
      .from(parentChild)
      .where(isNull(parentChild.deletedAt))
      .orderBy(asc(parentChild.createdAt), asc(parentChild.id)),
    db.select().from(familyOwner),
    db.select({ id: place.id, name: place.name }).from(place).where(isNull(place.deletedAt)).orderBy(asc(place.name)),
    db
      .select()
      .from(event)
      .where(and(notInArray(event.type, ["birth", "death", "marriage"]), isNull(event.marriageId), isNull(event.deletedAt)))
      .orderBy(sql`${event.startDate} nulls last`, asc(event.createdAt)),
    db.select().from(media).where(and(eq(media.type, "photo"), isNull(media.deletedAt))).orderBy(sql`${media.date} nulls last`, asc(media.createdAt)),
    db.select().from(mediaPerson),
    db.select({ story, author: user.name }).from(story).innerJoin(user, eq(user.id, story.authorId)).where(isNull(story.deletedAt)).orderBy(asc(story.createdAt)),
    db.select().from(storyPerson),
  ]);
  const placeNames = new Map(places.map((p) => [p.id, p.name]));
  const placeOf = (id: string | null) => (id ? (placeNames.get(id) ?? null) : null);
  const photos = await Promise.all(pictures.map(async (m) => ({ ...m, ...(await photoLinks(m.fileKey)) })));
  const smallOf = new Map(photos.map((p) => [p.id, p.small]));
  const here = new Set(rows.map((r) => r.person.id));
  const world: World = {
    families,
    people: rows.map(({ person: p, bd, bp, bl, dd, dp, dl }) => ({
      id: p.id,
      homeFamilyId: families.some((f) => f.id === p.homeFamilyId) ? p.homeFamilyId : null,
      birthName: p.birthName,
      currentName: p.currentName,
      nickname: p.nickname,
      gender: p.gender,
      lifeStatus: p.lifeStatus,
      birthOrder: p.birthOrder,
      bio: p.bio,
      birth: loose(bd, bp),
      birthPlace: placeOf(bl),
      death: loose(dd, dp),
      deathPlace: placeOf(dl),
      photo: smallOf.get(p.profilePhotoId ?? "") ?? null,
      photoId: smallOf.has(p.profilePhotoId ?? "") ? p.profilePhotoId : null,
    })),
    marriages: marriages.flatMap(({ date, precision, placeId, b, ...m }) =>
      b && here.has(m.a) && here.has(b) ? [{ ...m, b, date: loose(date, precision), place: placeOf(placeId) }] : [],
    ),
    links: links.filter((l) => here.has(l.parentId) && here.has(l.childId)),
    events: events.map((e) => ({
      id: e.id,
      personId: e.personId,
      familyId: e.familyId,
      title: e.title ?? e.type,
      text: e.description,
      date: loose(e.startDate, e.datePrecision),
      until: e.endDate?.slice(0, 4) ?? null,
      place: placeOf(e.placeId),
    })),
    photos: photos.map(({ id, familyId, caption, date, datePrecision, placeId, large, small }) => ({
      id,
      familyId,
      caption,
      date: loose(date, datePrecision),
      place: placeOf(placeId),
      people: inPhotos.filter((t) => t.mediaId === id && here.has(t.personId)).map((t) => t.personId),
      large,
      small,
    })),
    stories: stories.map(({ story: s, author }) => ({
      id: s.id,
      familyId: s.familyId,
      title: s.title,
      text: s.text,
      author,
      people: inStories.filter((t) => t.storyId === s.id && here.has(t.personId)).map((t) => t.personId),
    })),
    places: places.map((p) => p.name),
  };
  const linked = new Map(rows.flatMap(({ person: p }) => (p.linkedUserId ? [[p.linkedUserId, p.id] as const] : [])));
  return { world, graph: connect(world), owners, linked };
});
