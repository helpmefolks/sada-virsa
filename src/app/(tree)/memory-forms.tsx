"use client";

import { useEffect, useRef, useState } from "react";
import { type About, addEvent, addPhoto, addStory, deleteEvent, deletePhoto, deleteStory, updateEvent, updatePhoto, updateStory } from "@/app/family/memory-actions";
import { ActionForm } from "@/components/action-form";
import { useT } from "@/components/language";
import { DateFields, PlaceField } from "@/components/fields";
import { Picker } from "@/components/picker";
import { yearOf } from "@/lib/dates";
import { peopleItems } from "@/lib/find";
import { shrink } from "@/lib/shrink";
import { type Graph, type Happening, nameOf, type Photo, type Story } from "@/lib/world";
import type { Can } from "./tree";

export type { About };
type Common = { graph: Graph; done: () => void };

export function EventForm({ about, event, graph, can, done }: Common & { can: Can; about: About; event?: Happening }) {
  const t = useT();
  const [added, setAdded] = useState<{ file: File; url: string }[]>([]);
  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach((url) => URL.revokeObjectURL(url)), []);
  const saved = useRef(event?.id); // so that trying again after a photo fails doesn't add the event twice
  function choose(files: FileList | null) {
    const more = [...(files ?? [])].map((file) => ({ file, url: URL.createObjectURL(file) }));
    urls.current.push(...more.map((m) => m.url));
    setAdded((now) => [...now, ...more]);
  }
  async function save(form: FormData) {
    form.delete("photos");
    const result = saved.current ? await updateEvent(saved.current, form) : await addEvent(about, form);
    if (result.error !== undefined) return result;
    saved.current ??= result.id;
    // One at a time, so each stays small. Those that are in are not sent again.
    for (const one of added) {
      const pictures = await shrink(one.file);
      if (!pictures) return { error: t("The event is saved, but “{name}” can’t be opened as a photo here. Take it out, or choose another.", { name: one.file.name }) };
      const photo = new FormData();
      photo.set("large", pictures.large, "large.jpg");
      photo.set("small", pictures.small, "small.jpg");
      photo.set("event", saved.current!);
      if (about.kind === "person") photo.set("people", about.id);
      const sent = await addPhoto(about, photo);
      if (sent.error !== undefined) return sent;
      setAdded((now) => now.filter((a) => a !== one));
    }
    return result;
  }
  const photos = event ? graph.photosAt(event.id) : [];
  return (
    <>
      <ActionForm action={save} button={t("Save")} wait={added.length ? t("Adding photos…") : undefined} done={done}>
        <label>
          {t("What happened?")}
          <input name="title" defaultValue={event?.title} autoComplete="off" maxLength={120} required />
          <small>{t(about.kind === "family" ? "Such as “Opened the shop in Karol Bagh”" : "Such as “Moved to Delhi” or “Started teaching”")}</small>
        </label>
        <DateFields legend={t("When")} name="date" value={event?.date} />
        <label>
          {t("Until")}
          <input name="until" inputMode="numeric" maxLength={4} placeholder={t("Year")} defaultValue={event?.until ?? ""} autoComplete="off" />
          <small>{t("Only if it went on for years")}</small>
        </label>
        <PlaceField name="place" label={t("Where")} value={event?.place} places={graph.places} admin={can.care.admin} />
        <label>
          {t("More about it")}
          <textarea name="text" rows={4} defaultValue={event?.text ?? ""} />
        </label>
        <fieldset>
          <legend>{t("Photos")}</legend>
          {photos.length + added.length > 0 && (
            <ul className="stack">
              {photos.map((p) => <li key={p.id}><img src={p.small} alt={p.caption ?? t("Photo")} /></li>)}
              {added.map((a) => (
                <li key={a.url}>
                  <img src={a.url} alt={a.file.name} />
                  <button type="button" aria-label={t("Remove {name}", { name: a.file.name })} onClick={() => setAdded(added.filter((x) => x !== a))}>×</button>
                </li>
              ))}
            </ul>
          )}
          <label className="button light pick">
            {t("Choose photos")}
            <input
              type="file"
              name="photos"
              accept="image/*"
              multiple
              onChange={(e) => {
                choose(e.target.files);
                e.target.value = ""; // the same one can be chosen again
              }}
            />
          </label>
        </fieldset>
      </ActionForm>
      {event && <ActionForm action={deleteEvent.bind(null, event.id)} button={t("Delete event")} ask={t("Delete “{title}”?", { title: event.title })} done={done} quiet />}
    </>
  );
}

export function StoryForm({ about, story, graph, people, done }: Common & { about: About; story?: Story; people: string[] }) {
  const t = useT();
  const [tagged, setTagged] = useState(story?.people ?? people);
  return (
    <>
      <ActionForm action={story ? updateStory.bind(null, story.id) : addStory.bind(null, about)} button={t("Save story")} done={done}>
        <label>
          {t("Title")}
          <input name="title" defaultValue={story?.title} autoComplete="off" maxLength={120} required />
        </label>
        <label>
          {t("The story")}
          <textarea name="text" rows={10} defaultValue={story?.text} required />
        </label>
        <div className="where">
          <Picker free name="source" label={t("Source")} hint={t("Type a name, or leave empty")} items={peopleItems(graph, t)} start={story?.source ?? ""} />
          <small>{t("Choose who told it, or write anything, such as “An old letter”")}</small>
        </div>
        <PeoplePicker legend={t("Who is it about?")} graph={graph} value={tagged} change={setTagged} />
      </ActionForm>
      {story && <ActionForm action={deleteStory.bind(null, story.id)} button={t("Delete story")} ask={t("Delete “{title}”?", { title: story.title })} done={done} quiet />}
    </>
  );
}

type PhotoProps = Common & { can: Can; removed?: () => void } & ({ photo: Photo; about?: undefined; people?: undefined } | { photo?: undefined; about: About; people: string[] });

export function PhotoForm({ about, photo, graph, people = [], can, done, removed }: PhotoProps) {
  const t = useT();
  const [tagged, setTagged] = useState(photo?.people ?? people);
  const [chosen, setChosen] = useState<{ url: string; name: string } | null>(null);
  useEffect(() => () => {
    if (chosen) URL.revokeObjectURL(chosen.url);
  }, [chosen]);
  async function add(form: FormData) {
    const file = form.get("file") as File;
    form.delete("file");
    const pictures = await shrink(file);
    if (!pictures) return { error: t("This file can’t be opened as a photo here. Save it as a JPEG or PNG and try again.") };
    form.set("large", pictures.large, "large.jpg");
    form.set("small", pictures.small, "small.jpg");
    return addPhoto(about!, form);
  }
  // What happened to those in it, and to the family
  const familyId = photo?.familyId ?? (about?.kind === "family" ? about.id : null);
  const events = [...tagged.filter((id) => can.edit.includes(id)), ...(familyId && can.families.includes(familyId) ? [familyId] : [])].flatMap(graph.eventsOf);
  const now = photo?.eventId && !events.some((e) => e.id === photo.eventId) ? graph.event(photo.eventId) : undefined;
  if (now) events.push(now);
  const faces = tagged.filter((id) => can.edit.includes(id)).map((id) => graph.person(id)!);
  return (
    <>
      <ActionForm action={photo ? updatePhoto.bind(null, photo.id) : add} button={t(photo ? "Save" : "Add photo")} wait={photo ? undefined : t("Adding photo…")} said={photo ? undefined : t("Photo added")} done={done}>
        {!photo && (
          <div className="new-photo">
            {chosen && <img src={chosen.url} alt={chosen.name} />}
            <label className="button light pick">
              {t(chosen ? "Choose another photo" : "Choose a photo")}
              <input
                type="file"
                name="file"
                accept="image/*"
                required
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  setChosen(file ? { url: URL.createObjectURL(file), name: file.name } : null);
                }}
              />
            </label>
            <small>{t("Photos of old letters and papers are welcome too")}</small>
          </div>
        )}
        <label>
          {t("Caption")}
          <input name="caption" defaultValue={photo?.caption ?? ""} autoComplete="off" maxLength={300} />
        </label>
        <DateFields legend={t("When")} name="date" value={photo?.date} />
        <PlaceField name="place" label={t("Where")} value={photo?.place} places={graph.places} admin={can.care.admin} />
        <PeoplePicker legend={t("Who is in it?")} graph={graph} value={tagged} change={setTagged} />
        {events.length > 0 && (
          <label>
            {t("Goes with")}
            <select name="event" defaultValue={photo?.eventId ?? ""}>
              <option value="">{t("No event")}</option>
              {events.map((e) => <option key={e.id} value={e.id}>{[e.date && yearOf(e.date, t), e.title].filter(Boolean).join(": ")}</option>)}
            </select>
          </label>
        )}
        {faces.length > 0 && (
          <fieldset>
            <legend>{t("Use as the profile photo of")}</legend>
            {faces.map((p) => (
              <label key={p.id} className="tick">
                <input type="checkbox" name="profile" value={p.id} defaultChecked={photo ? p.photoId === photo.id : about.kind === "person" && about.id === p.id && !p.photoId} />
                {nameOf(p)}
              </label>
            ))}
          </fieldset>
        )}
      </ActionForm>
      {photo && <ActionForm action={deletePhoto.bind(null, photo.id)} button={t("Delete photo")} ask={t("Delete this photo? This can’t be undone.")} done={removed} quiet />}
    </>
  );
}

function PeoplePicker({ legend, graph, value, change }: { legend: string; graph: Graph; value: string[]; change: (ids: string[]) => void }) {
  const t = useT();
  return (
    <fieldset>
      <legend>{legend}</legend>
      {value.length > 0 && (
        <ul className="picked">
          {value.map((id) => (
            <li key={id}>
              <input type="hidden" name="people" value={id} />
              {nameOf(graph.person(id)!)}
              <button type="button" aria-label={t("Remove {name}", { name: nameOf(graph.person(id)!) })} onClick={() => change(value.filter((v) => v !== id))}>×</button>
            </li>
          ))}
        </ul>
      )}
      <Picker clears hideLabel label={t("Add a person")} hint={t("Add a person")} items={peopleItems(graph, t, graph.people.filter((p) => !value.includes(p.id)))} pick={(id) => change([...value, id])} />
    </fieldset>
  );
}
