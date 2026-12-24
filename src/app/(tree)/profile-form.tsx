"use client";

import { useEffect, useState } from "react";
import { addPhoto, setProfilePhoto, setYoungPhoto } from "@/app/family/memory-actions";
import { ActionForm } from "@/components/action-form";
import { useT } from "@/components/language";
import { shrink } from "@/lib/shrink";
import type { Person, Photo } from "@/lib/world";
import { Frame } from "./frame";

type Pictures = NonNullable<Awaited<ReturnType<typeof shrink>>>;

// The picture in someone's frame: a new photo, one they are already in, or back to the drawn face.
// old: whether the photo they have now is deleted when a new one is saved
// young: the one from when they were young instead, for then and now
export function ProfileForm({ person, name, photos, old, young, done }: { person: Person; name: string; photos: Photo[]; old: boolean; young?: boolean; done: () => void }) {
  const t = useT();
  const [fresh, setFresh] = useState<{ pictures: Pictures; url: string } | null>(null);
  const [known, setKnown] = useState(young ? person.youngId : person.photoId);
  const [problem, setProblem] = useState("");
  const [opening, setOpening] = useState(false);
  useEffect(() => () => {
    if (fresh) URL.revokeObjectURL(fresh.url);
  }, [fresh]);

  async function open(file?: File) {
    if (!file) return;
    setOpening(true);
    const pictures = await shrink(file);
    setOpening(false);
    setProblem(pictures ? "" : t("This file can’t be opened as a photo here. Save it as a JPEG or PNG and try again."));
    if (pictures) setFresh({ pictures, url: URL.createObjectURL(pictures.small) });
  }

  async function save() {
    if (!fresh) return known ? (young ? setYoungPhoto : setProfilePhoto)(person.id, known) : { error: t("Choose a photo first.") };
    const form = new FormData();
    form.set("large", fresh.pictures.large, "large.jpg");
    form.set("small", fresh.pictures.small, "small.jpg");
    form.set("people", person.id);
    form.set(young ? "young" : "profile", person.id);
    form.set("replace", young ? "young" : "profile");
    return addPhoto({ kind: "person", id: person.id }, form);
  }

  const shown = fresh?.url ?? photos.find((p) => p.id === known)?.small ?? (young ? null : person.photo);
  return (
    <>
      <ActionForm action={save} button={t("Save photo")} wait={t("Saving photo…")} done={done}>
        <div className="try">
          <Frame person={{ ...person, photo: shown }} />
          <div>
            <label className="button light pick">
              {t(opening ? "Opening…" : fresh ? "Choose another photo" : "Choose a photo")}
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  open(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
            <small>{t(fresh && old ? "The photo it replaces will be deleted." : "A photo of just {name}, with their face near the top, looks best.", { name })}</small>
          </div>
        </div>
        {problem && <p role="alert" className="error">{problem}</p>}
        {photos.length > 0 && (
          <fieldset>
            <legend>{t("Or use one they are already in")}</legend>
            <div className="known">
              {photos.map((p, i) => (
                <label key={p.id}>
                  <input
                    type="radio"
                    name="known"
                    checked={!fresh && known === p.id}
                    onChange={() => {
                      setFresh(null);
                      setKnown(p.id);
                    }}
                    aria-label={p.caption ?? `${t("Photo")} ${i + 1}`}
                  />
                  <img src={p.small} alt="" />
                </label>
              ))}
            </div>
          </fieldset>
        )}
      </ActionForm>
      {young && person.youngId && <ActionForm action={() => setYoungPhoto(person.id, null)} button={t("Don’t show then and now")} done={done} quiet />}
      {!young && person.photo && <ActionForm action={() => setProfilePhoto(person.id, null)} button={t("Use the drawn face instead")} done={done} quiet />}
    </>
  );
}
