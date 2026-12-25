// The family data. Trees, siblings, cousins, founders and widowhood are worked out from it, never stored.
import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  check,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth-schema";

export * from "./auth-schema";

export const gender = pgEnum("gender", ["male", "female", "other"]);
export const lifeStatus = pgEnum("life_status", ["living", "deceased", "unknown"]);
export const marriageStatus = pgEnum("marriage_status", ["current", "divorced", "unknown"]);
export const datePrecision = pgEnum("date_precision", ["exact", "month", "year", "approximate"]);
export const landscape = pgEnum("landscape", ["domes", "palms", "dunes", "hills", "river", "peaks", "mustard", "wheat", "pind", "chinar"]);
export const mediaType = pgEnum("media_type", ["photo", "document", "audio", "video"]);
export const certainty = pgEnum("certainty", ["certain", "likely", "unsure"]);
export const recordType = pgEnum("record_type", [
  "family",
  "person",
  "marriage",
  "parent_child",
  "event",
  "place",
  "media",
  "story",
]);

// On every main table. Deleting sets deletedAt, so mistakes can be undone.
const tracked = {
  createdBy: text("created_by")
    .notNull()
    .references(() => user.id),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
};

/* ---------- Family tree ---------- */

export const family = pgTable("family", {
  id: uuid("id").primaryKey().defaultRandom(),
  surname: text("surname").notNull(),
  // The scenery their tree stands in
  landscape: landscape("landscape").default("hills").notNull(),
  ancestralPlaceId: uuid("ancestral_place_id").references(() => place.id),
  origin: text("origin"),
  story: text("story"),
  photoId: uuid("photo_id").references((): AnyPgColumn => media.id),
  ...tracked,
});

export const person = pgTable(
  "person",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // The family they were born into. Marriage never changes it. Empty if not known.
    homeFamilyId: uuid("home_family_id").references(() => family.id),
    // The account of this person, if they have one
    linkedUserId: text("linked_user_id").references(() => user.id, { onDelete: "set null" }),
    birthName: text("birth_name").notNull(),
    currentName: text("current_name"),
    nickname: text("nickname"),
    gender: gender("gender"),
    lifeStatus: lifeStatus("life_status").notNull(),
    // Order among siblings, for when birth years are missing
    birthOrder: integer("birth_order"),
    // The drawn face chosen for them, a number in face-styles.tsx. Empty: a random one that stays the same
    avatar: integer("avatar"),
    bio: text("bio"),
    profilePhotoId: uuid("profile_photo_id").references((): AnyPgColumn => media.id),
    // A photo from when they were young, shown beside the one they have now
    youngPhotoId: uuid("young_photo_id").references((): AnyPgColumn => media.id),
    knownForPlaceId: uuid("known_for_place_id").references(() => place.id),
    ...tracked,
  },
  (t) => [
    index("person_home_family_idx").on(t.homeFamilyId),
    uniqueIndex("person_linked_user_unique").on(t.linkedUserId).where(sql`${t.deletedAt} is null`),
  ],
);

export const marriage = pgTable(
  "marriage",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    partner1Id: uuid("partner1_id")
      .notNull()
      .references(() => person.id),
    // Empty if not known
    partner2Id: uuid("partner2_id").references(() => person.id),
    status: marriageStatus("status").default("current").notNull(),
    ...tracked,
  },
  (t) => [
    index("marriage_partner1_idx").on(t.partner1Id),
    index("marriage_partner2_idx").on(t.partner2Id),
    check("marriage_two_people", sql`${t.partner1Id} <> ${t.partner2Id}`),
  ],
);

// Nobody can be their own ancestor. The database only blocks being your own parent; check the rest when saving.
export const parentChild = pgTable(
  "parent_child",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    parentId: uuid("parent_id")
      .notNull()
      .references(() => person.id),
    childId: uuid("child_id")
      .notNull()
      .references(() => person.id),
    ...tracked,
  },
  (t) => [
    uniqueIndex("parent_child_unique").on(t.parentId, t.childId).where(sql`${t.deletedAt} is null`),
    index("parent_child_child_idx").on(t.childId),
    check("parent_child_two_people", sql`${t.parentId} <> ${t.childId}`),
  ],
);

/* ---------- Life details ---------- */

export const event = pgTable(
  "event",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Belongs to exactly one of these three
    personId: uuid("person_id").references(() => person.id),
    marriageId: uuid("marriage_id").references(() => marriage.id),
    familyId: uuid("family_id").references(() => family.id),
    // Always `birth`, `death` or `marriage` for those three, and `home` for where someone lives now. Anything else is free text.
    type: text("type").notNull(),
    title: text("title"),
    description: text("description"),
    // Always a full date. If only 1964 is known, save 1964-01-01 with the precision `year`.
    startDate: date("start_date"),
    endDate: date("end_date"),
    datePrecision: datePrecision("date_precision").default("exact").notNull(),
    placeId: uuid("place_id").references(() => place.id),
    ...tracked,
  },
  (t) => [
    index("event_person_idx").on(t.personId),
    index("event_marriage_idx").on(t.marriageId),
    index("event_family_idx").on(t.familyId),
    uniqueIndex("event_one_birth_and_death")
      .on(t.personId, t.type)
      .where(sql`${t.type} in ('birth', 'death') and ${t.deletedAt} is null`),
    uniqueIndex("event_one_marriage")
      .on(t.marriageId)
      .where(sql`${t.type} = 'marriage' and ${t.deletedAt} is null`),
    check("event_one_owner", sql`num_nonnulls(${t.personId}, ${t.marriageId}, ${t.familyId}) = 1`),
  ],
);

export const place = pgTable("place", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  village: text("village"),
  district: text("district"),
  state: text("state"),
  country: text("country"),
  latitude: doublePrecision("latitude"),
  longitude: doublePrecision("longitude"),
  ...tracked,
});

export const media = pgTable(
  "media",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    familyId: uuid("family_id")
      .notNull()
      .references((): AnyPgColumn => family.id),
    // The event it shows, such as a wedding
    eventId: uuid("event_id").references(() => event.id),
    type: mediaType("type").notNull(),
    // The storage key, never a full URL
    fileKey: text("file_key").notNull().unique(),
    caption: text("caption"),
    date: date("date"),
    datePrecision: datePrecision("date_precision"),
    placeId: uuid("place_id").references(() => place.id),
    ...tracked,
  },
  (t) => [index("media_family_idx").on(t.familyId), index("media_event_idx").on(t.eventId)],
);

export const mediaPerson = pgTable(
  "media_person",
  {
    mediaId: uuid("media_id")
      .notNull()
      .references(() => media.id, { onDelete: "cascade" }),
    personId: uuid("person_id")
      .notNull()
      .references(() => person.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.mediaId, t.personId] }), index("media_person_person_idx").on(t.personId)],
);

export const story = pgTable(
  "story",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    familyId: uuid("family_id")
      .notNull()
      .references(() => family.id),
    authorId: text("author_id")
      .notNull()
      .references(() => user.id),
    title: text("title").notNull(),
    text: text("text").notNull(),
    ...tracked,
  },
  (t) => [index("story_family_idx").on(t.familyId)],
);

export const storyPerson = pgTable(
  "story_person",
  {
    storyId: uuid("story_id")
      .notNull()
      .references(() => story.id, { onDelete: "cascade" }),
    personId: uuid("person_id")
      .notNull()
      .references(() => person.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.storyId, t.personId] }), index("story_person_person_idx").on(t.personId)],
);

// Where a fact came from. recordId can point at any table, so the database cannot check it.
export const source = pgTable(
  "source",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    recordType: recordType("record_type").notNull(),
    recordId: uuid("record_id").notNull(),
    description: text("description").notNull(),
    certainty: certainty("certainty").notNull(),
    ...tracked,
  },
  (t) => [index("source_record_idx").on(t.recordType, t.recordId)],
);

/* ---------- Access ---------- */

// Who can edit a family. Everyone with an account can view, and the admin can edit everything, so neither is stored here.
export const familyOwner = pgTable(
  "family_owner",
  {
    familyId: uuid("family_id")
      .notNull()
      .references(() => family.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.familyId, t.userId] }), index("family_owner_user_idx").on(t.userId)],
);

/* ---------- Logs, for the admin only ---------- */

// Every save to the trees. The database writes these lines itself (note_change in drizzle/0005), so none can be missed.
// Lines from before the log began were made from the dates on the rows, without old and new values.
export const changeLog = pgTable(
  "change_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    at: timestamp("at", { withTimezone: true }).default(sql`clock_timestamp()`).notNull(),
    // The same for everything saved in one go
    savedAt: timestamp("saved_at", { withTimezone: true }).defaultNow().notNull(),
    // Kept as text, so the line outlives the account
    byId: text("by_id"),
    byName: text("by_name"),
    tableName: text("table_name").notNull(),
    recordId: text("record_id").notNull(),
    did: text("did", { enum: ["added", "changed", "deleted", "erased"] }).notNull(),
    // The whole row, before and after
    before: jsonb("before").$type<Record<string, unknown>>(),
    after: jsonb("after").$type<Record<string, unknown>>(),
  },
  (t) => [index("change_log_record_idx").on(t.tableName, t.recordId)],
);

export const accessDid = ["signed-in", "created", "turned-off", "turned-on", "deleted", "password-changed", "password-reset", "linked", "unlinked", "owner-added", "owner-removed", "downloaded"] as const;

// Sign-ins, accounts, who can edit, and downloads
export const accessLog = pgTable("access_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  at: timestamp("at", { withTimezone: true }).default(sql`clock_timestamp()`).notNull(),
  byId: text("by_id"),
  byName: text("by_name"),
  did: text("did", { enum: accessDid }).notNull(),
  // The account it was done to
  whomId: text("whom_id"),
  whomName: text("whom_name"),
  // The family, the person they are, or what was downloaded
  about: text("about"),
});
