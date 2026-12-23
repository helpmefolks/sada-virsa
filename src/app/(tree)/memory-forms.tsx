"use client";

import { useState } from "react";
import { type About, addEvent, addPhoto, addStory, deleteEvent, deletePhoto, deleteStory, updateEvent, updatePhoto, updateStory } from "@/app/family/memory-actions";
import { ActionForm } from "@/components/action-form";
import { DateFields, PlaceField } from "@/components/fields";
import { lifespan } from "@/lib/dates";
import { shrink } from "@/lib/shrink";
import { type Graph, type Happening, nameOf, type Person, type Photo, type Story } from "@/lib/world";
import type { Can } from "./tree";

export type { About };
type Common = { graph: Graph; done: () => void };

export function EventForm({ about, event, graph, done }: Common & { about: About; event?: Happening }) {
  return (
    <>
      <ActionForm action={event ? updateEvent.bind(null, event.id) : addEvent.bind(null, about)} button="Save" done={done}>
        <label>
          What happened?
          <input name="title" defaultValue={event?.title} autoComplete="off" maxLength={120} required />
          <small>{about.kind === "family" ? "Such as “Opened the shop in Karol Bagh”" : "Such as “Moved to Delhi” or “Started teaching”"}</small>
        </label>
        <DateFields legend="When" name="date" value={event?.date} />
        <label>
          Until
          <input name="until" inputMode="numeric" maxLength={4} placeholder="Year" defaultValue={event?.until ?? ""} autoComplete="off" />
          <small>Only if it went on for years</small>
        </label>
        <PlaceField name="place" label="Where" value={event?.place} places={graph.places} />
        <label>
          More about it
          <textarea name="text" rows={4} defaultValue={event?.text ?? ""} />
        </label>
      </ActionForm>
      {event && <ActionForm action={deleteEvent.bind(null, event.id)} button="Delete event" ask={`Delete “${event.title}”?`} done={done} quiet />}
    </>
  );
}

export function StoryForm({ about, story, graph, people, done }: Common & { about: About; story?: Story; people: string[] }) {
  const [tagged, setTagged] = useState(story?.people ?? people);
  return (
    <>
      <ActionForm action={story ? updateStory.bind(null, story.id) : addStory.bind(null, about)} button="Save story" done={done}>
        <label>
          Title
          <input name="title" defaultValue={story?.title} autoComplete="off" maxLength={120} required />
        </label>
        <label>
          The story
          <textarea name="text" rows={10} defaultValue={story?.text} required />
        </label>
        <PeoplePicker legend="Who is it about?" graph={graph} value={tagged} change={setTagged} />
      </ActionForm>
      {story && <ActionForm action={deleteStory.bind(null, story.id)} button="Delete story" ask={`Delete “${story.title}”?`} done={done} quiet />}
    </>
  );
}

type PhotoProps = Common & { can: Can; removed?: () => void } & ({ photo: Photo; about?: undefined; people?: undefined } | { photo?: undefined; about: About; people: string[] });

export function PhotoForm({ about, photo, graph, people = [], can, done, removed }: PhotoProps) {
  const [tagged, setTagged] = useState(photo?.people ?? people);
  async function add(form: FormData) {
    const file = form.get("file") as File;
    form.delete("file");
    const pictures = await shrink(file);
    if (!pictures) return { error: "This file can’t be opened as a photo here. Save it as a JPEG or PNG and try again." };
    form.set("large", pictures.large, "large.jpg");
    form.set("small", pictures.small, "small.jpg");
    return addPhoto(about!, form);
  }
  const faces = tagged.filter((id) => can.edit.includes(id)).map((id) => graph.person(id)!);
  return (
    <>
      <ActionForm action={photo ? updatePhoto.bind(null, photo.id) : add} button={photo ? "Save" : "Add photo"} wait={photo ? undefined : "Adding photo…"} done={done}>
        {!photo && (
          <label>
            Photo
            <input type="file" name="file" accept="image/*" required />
            <small>Photos of old letters and papers are welcome too</small>
          </label>
        )}
        <label>
          Caption
          <input name="caption" defaultValue={photo?.caption ?? ""} autoComplete="off" maxLength={300} />
        </label>
        <DateFields legend="When" name="date" value={photo?.date} />
        <PlaceField name="place" label="Where" value={photo?.place} places={graph.places} />
        <PeoplePicker legend="Who is in it?" graph={graph} value={tagged} change={setTagged} />
        {faces.length > 0 && (
          <fieldset>
            <legend>Use as the profile photo of</legend>
            {faces.map((p) => (
              <label key={p.id} className="tick">
                <input type="checkbox" name="profile" value={p.id} defaultChecked={photo ? p.photoId === photo.id : about.kind === "person" && about.id === p.id && !p.photoId} />
                {nameOf(p)}
              </label>
            ))}
          </fieldset>
        )}
      </ActionForm>
      {photo && <ActionForm action={deletePhoto.bind(null, photo.id)} button="Delete photo" ask="Delete this photo?" done={removed} quiet />}
    </>
  );
}

function PeoplePicker({ legend, graph, value, change }: { legend: string; graph: Graph; value: string[]; change: (ids: string[]) => void }) {
  const about = (p: Person) => [graph.family(p.homeFamilyId)?.surname, lifespan(p)].filter(Boolean).join(", ");
  const people = [...graph.people].sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  return (
    <fieldset>
      <legend>{legend}</legend>
      {value.length > 0 && (
        <ul className="picked">
          {value.map((id) => (
            <li key={id}>
              <input type="hidden" name="people" value={id} />
              {nameOf(graph.person(id)!)}
              <button type="button" aria-label={`Remove ${nameOf(graph.person(id)!)}`} onClick={() => change(value.filter((v) => v !== id))}>×</button>
            </li>
          ))}
        </ul>
      )}
      <select aria-label="Add a person" value="" onChange={(e) => change([...value, e.target.value])}>
        <option value="" disabled>Add a person</option>
        {people.filter((p) => !value.includes(p.id)).map((p) => (
          <option key={p.id} value={p.id}>{about(p) ? `${nameOf(p)} (${about(p)})` : nameOf(p)}</option>
        ))}
      </select>
    </fieldset>
  );
}
