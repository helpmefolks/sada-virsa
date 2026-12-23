"use client";

import { useEffect, useRef, useState } from "react";
import { ActionForm } from "@/components/action-form";
import { FamilyFields } from "@/components/family-form";
import { Choices, DateFields, living, PlaceField } from "@/components/fields";
import { Picker } from "@/components/picker";
import { lifespan, type LooseDate, showDate, yearOf } from "@/lib/dates";
import { vignette } from "@/lib/draw-land";
import { familyItem } from "@/lib/find";
import { relation, spouseWord } from "@/lib/kin";
import { type Landscape, landscapes } from "@/lib/landscapes";
import { type Family, familyName, type Graph, type Marriage, nameOf, type Person, type Place, wholePlace } from "@/lib/world";
import { addFirstPerson, deleteFamily, updateFamily } from "@/app/family/actions";
import { deleteMarriage, updateMarriage } from "@/app/family/marriage-actions";
import { addRelative, erasePerson, removePerson, unlinkParent, updatePerson } from "@/app/family/person-actions";
import { Chip } from "./chip";
import { Face, styleCount, styleOf } from "./face";
import { Frame, Rings } from "./frame";
import { FamilyHistory, PersonLife } from "./life";
import { type About, EventForm, PhotoForm, StoryForm } from "./memory-forms";
import { Gallery } from "./photos";
import { LookedAfter, ManageOwners } from "./owners";
import { RelativeForm } from "./relative-form";
import { go, plain } from "./shell";
import { ProfileForm } from "./profile-form";
import { Stories } from "./stories";
import type { Can } from "./tree";

export type Target = { kind: "person"; person: Person } | { kind: "marriage"; marriage: Marriage } | { kind: "family"; family: Family };
type Props = {
  target: Target;
  graph: Graph;
  familyId: string;
  you: string | null;
  can: Can;
  hrefOf: (id: string) => string;
  close: () => void;
  full: boolean; // the big window with everything, instead of the panel beside the tree
  openHere: (familyId: string, near?: string) => void;
  canOpen: (familyId: string) => boolean;
  unfold: (id: string) => void;
};
// Reading, or the form that is open: "event", "photo" and "story" add one, "event:id" and "story:id" change it
type Mode = "read" | "edit" | "add" | "face" | "owners" | "photo" | "event" | "story" | `event:${string}` | `story:${string}`;

export function Panel(props: Props) {
  const { target, graph, familyId, full, close } = props;
  const [mode, setMode] = useState<Mode>("read");
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!full) return;
    const window = box.current as HTMLDialogElement;
    window.showModal();
    return () => window.close();
  }, [full]);
  useEffect(() => {
    if (box.current!.querySelector(".tale[open]")) return; // a story was opened from the tree
    box.current!.scrollTop = 0;
    box.current!.querySelector("h2")!.focus({ preventScroll: true });
  }, [mode]);

  const home = target.kind === "person" ? target.person.homeFamilyId : target.kind === "marriage" ? graph.person(target.marriage.a)!.homeFamilyId : target.family.id;
  const land = graph.family(home ?? familyId)!.landscape;
  // From the big window, people and marriages open in the big window too
  const more = full ? "&full" : "";
  const parts = { ...props, land, setMode, hrefOf: (id: string) => props.hrefOf(id) + more, wedding: (id: string) => `/family/${familyId}?marriage=${id}${more}` };
  const memory = !["read", "edit", "add", "face", "owners"].includes(mode);
  const style = { "--deep": landscapes[land].deep } as React.CSSProperties;
  const inside = (
    <>
      <button className="pill shut" onClick={close}>Close</button>
      {memory && <MemoryForm {...parts} mode={mode} />}
      {target.kind === "person" && mode === "read" && <ReadPerson {...parts} person={target.person} />}
      {target.kind === "person" && mode === "edit" && <EditPerson {...parts} person={target.person} />}
      {target.kind === "person" && mode === "face" && (
        <>
          <h2 tabIndex={-1}>Photo of {nameOf(target.person)}</h2>
          <ProfileForm person={target.person} name={nameOf(target.person).split(" ")[0]} photos={graph.photosOf(target.person.id)} done={() => setMode("read")} />
          <Back setMode={setMode} />
        </>
      )}
      {target.kind === "person" && mode === "add" && (
        <>
          <h2 tabIndex={-1}>Add a relative</h2>
          <RelativeForm
            key={target.person.id}
            action={addRelative.bind(null, target.person.id)}
            done={() => {
              props.unfold(target.person.id);
              setMode("read");
            }}
            graph={graph}
            person={target.person}
            addTo={props.can.addTo}
          />
          <Back setMode={setMode} />
        </>
      )}
      {target.kind === "marriage" && !memory && <MarriagePanel {...parts} marriage={target.marriage} mode={mode} />}
      {target.kind === "family" && !memory && <FamilyPanel {...parts} family={target.family} mode={mode} />}
    </>
  );
  if (!full) return <aside ref={box} className="panel" aria-label="Details" style={style}>{inside}</aside>;
  return (
    <dialog
      ref={box as React.RefObject<HTMLDialogElement>}
      className="panel full"
      aria-label="Details"
      style={style}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        if (mode === "read") close();
        else setMode("read");
      }}
      // The browser may close it by itself, after Escape is pressed twice
      onClose={(e) => e.target === e.currentTarget && e.currentTarget.isConnected && !e.currentTarget.open && close()}
      onClick={(e) => {
        if (e.target !== e.currentTarget || mode !== "read") return;
        const r = e.currentTarget.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
      }}
    >
      {inside}
    </dialog>
  );
}

function MemoryForm({ target, graph, can, mode, setMode }: Parts & { mode: Mode }) {
  const [what, id] = mode.split(":");
  const done = () => setMode("read");
  const about: About = { kind: target.kind, id: target.kind === "person" ? target.person.id : target.kind === "marriage" ? target.marriage.id : target.family.id };
  const people = target.kind === "person" ? [target.person.id] : target.kind === "marriage" ? [target.marriage.a, target.marriage.b] : [];
  const event = id ? graph.eventsOf(about.id).find((e) => e.id === id) : undefined;
  const story = id ? [...graph.familyStories(about.id), ...graph.storiesOf(...people)].find((s) => s.id === id) : undefined;
  return (
    <>
      <h2 tabIndex={-1}>{id ? "Edit" : "Add"} {what === "event" ? "an event" : `a ${what}`}</h2>
      {what === "event" && <EventForm {...{ about, event, graph, can, done }} />}
      {what === "photo" && <PhotoForm {...{ about, graph, people, can, done }} />}
      {what === "story" && <StoryForm {...{ about, story, graph, people, done }} />}
      <Back setMode={setMode} />
    </>
  );
}

type Parts = Props & { land: Landscape; setMode: (m: Mode) => void; wedding: (id: string) => string };

const Back = ({ setMode }: { setMode: (m: Mode) => void }) => (
  <button type="button" className="link" onClick={() => setMode("read")}>Cancel</button>
);

const Scene = ({ land, full }: { land: Landscape; full: boolean }) => (
  <div className="scene-strip" dangerouslySetInnerHTML={{ __html: full ? vignette(land, 1080, 190, 3) : vignette(land, 460, 150, 3) }} />
);

const some = (n: number, one: string, many: string) => (n ? [`${n} ${n === 1 ? one : many}`] : []);

// Opens the big window, and says what is waiting there
function More({ href, about, photos, stories, events }: { href: string; about: string; photos: number; stories: number; events: number }) {
  const waiting = [...some(photos, "photo", "photos"), ...some(stories, "story", "stories"), ...some(events, "event", "events")];
  return (
    <div className="more">
      <a href={href} className="button" onClick={(e) => plain(e) && go(href)}>More about {about}</a>
      {waiting.length > 0 && <small>{waiting.join(", ")}</small>}
    </div>
  );
}

// At the end of the big window
function Remember({ about, empty, mayEdit, setMode }: { about: string; empty: boolean; mayEdit: boolean; setMode: (m: Mode) => void }) {
  if (!mayEdit) return empty ? <p className="quiet">Photos and stories about {about} will appear here.</p> : null;
  return (
    <section className="remember">
      <h3>{empty ? `What do you remember about ${about}?` : "Add to these memories"}</h3>
      <div>
        <button className="button light" onClick={() => setMode("photo")}>Add a photo</button>
        <button className="button light" onClick={() => setMode("story")}>Tell a story</button>
        <button className="button light" onClick={() => setMode("event")}>Add an event</button>
      </div>
    </section>
  );
}

const whenWhere = (date: LooseDate | null, place: Place | null) => [date && showDate(date), place && `in ${wholePlace(place)}`].filter(Boolean).join(" ");

function age({ birth, death }: Person) {
  if (!birth || !death || birth.precision === "approximate" || death.precision === "approximate") return "";
  const exact = birth.precision === "exact" && death.precision === "exact";
  const years = Number(death.date.slice(0, 4)) - Number(birth.date.slice(0, 4)) - (exact && death.date.slice(5) < birth.date.slice(5) ? 1 : 0);
  return years > 0 ? `, to the age of ${exact ? "" : "about "}${years}` : "";
}

function ReadPerson({ person, graph, familyId, you, can, hrefOf, wedding, land, setMode, full, openHere, canOpen }: Parts & { person: Person }) {
  const name = nameOf(person);
  const parents = graph.parents(person.id);
  const children = graph.children(person.id);
  const marriages = graph.marriages(person.id);
  const rel = relation(graph, you, person.id);
  const known = [person.currentName && `Born ${person.birthName}`, person.nickname && `${person.currentName ? "known" : "Known"} as ${person.nickname}`].filter(Boolean).join(", ");
  const facts = [
    (person.birth || person.birthPlace) && `Born ${whenWhere(person.birth, person.birthPlace)}.`,
    person.death ? `Lived until ${whenWhere(person.death, person.deathPlace)}${age(person)}.` : person.deathPlace ? `Passed away in ${wholePlace(person.deathPlace)}.` : person.lifeStatus === "deceased" && "Remembered with love.",
  ].filter(Boolean);
  const other = person.homeFamilyId !== familyId ? graph.family(person.homeFamilyId) : undefined;
  const mayEdit = can.edit.includes(person.id);
  const first = name.split(" ")[0];
  const photos = graph.photosOf(person.id);
  const stories = graph.storiesOf(person.id);
  const events = graph.eventsOf(person.id);
  const word = (p: Person, m: string, f: string, n: string) => (p.gender === "male" ? m : p.gender === "female" ? f : n);
  const about = (
    <>
      {facts.length > 0 && <p>{facts.join(" ")}</p>}
      {person.bio && <p className="bio">{person.bio}</p>}
      {!full && <More href={`${hrefOf(person.id)}&full`} about={first} photos={photos.length} stories={stories.length} events={events.length} />}
      {parents.length + children.length + marriages.length > 0 && (
        <dl className="kin">
          {parents.length > 0 && <dt>Parents</dt>}
          {parents.length > 0 && <dd>{parents.map((p) => <Chip key={p.id} person={p} note={word(p, "Father", "Mother", "Parent")} hrefOf={hrefOf} />)}</dd>}
          {marriages.length > 0 && <dt>Married</dt>}
          {marriages.length > 0 && (
            <dd>
              {marriages.map((m) => {
                const partner = graph.partner(m, person.id);
                const href = wedding(m.id);
                const text = m.date ? `Married ${yearOf(m.date)}` : m.status === "divorced" ? "Once married" : spouseWord(partner.gender);
                return <Chip key={m.id} person={partner} note={<a href={href} onClick={(e) => plain(e) && go(href)}>{text}</a>} hrefOf={hrefOf} />;
              })}
            </dd>
          )}
          {children.length > 0 && <dt>Children</dt>}
          {children.length > 0 && <dd>{children.map((p) => <Chip key={p.id} person={p} note={word(p, "Son", "Daughter", "Child")} hrefOf={hrefOf} />)}</dd>}
        </dl>
      )}
      {other && <Into family={other} note={`Where ${first} was born`} here={canOpen(other.id) ? () => openHere(other.id, person.id) : undefined} />}
      {mayEdit && (
        <footer>
          <button className="button light" onClick={() => setMode("add")}>Add a relative</button>
          <button className="link" onClick={() => setMode("edit")}>Edit {first}</button>
        </footer>
      )}
    </>
  );
  return (
    <>
      <header>
        <Scene land={land} full={full} />
        {mayEdit ? (
          <button className="portrait" aria-label={`${person.photo ? "Change" : "Add"} the photo of ${name}`} onClick={() => setMode("face")}>
            <Frame person={person} />
            <span>
              <svg viewBox="0 0 20 16" aria-hidden="true"><path d="M7 1.5h6l1.4 2.2H18q1 0 1 1V14q0 1-1 1H2q-1 0-1-1V4.7q0-1 1-1h3.6z" /><circle cx="10" cy="9" r="3.3" /></svg>
              {person.photo ? "Change" : "Add photo"}
            </span>
          </button>
        ) : (
          <Frame person={person} />
        )}
        <div>
          <h2 tabIndex={-1}>{name}</h2>
          {known && <p>{known}</p>}
          {rel && <p className="rel">{rel}</p>}
        </div>
      </header>
      {full ? (
        <div className="cols">
          <div>{about}</div>
          <div>
            <PersonLife {...{ person, graph, hrefOf, wedding }} edit={mayEdit ? (id) => setMode(`event:${id}`) : undefined} />
            <Stories {...{ stories, graph, can, hrefOf }} except={person.id} edit={(id) => setMode(`story:${id}`)} />
            <Remember about={first} empty={!photos.length && !stories.length && !events.length} mayEdit={mayEdit} setMode={setMode} />
          </div>
        </div>
      ) : (
        about
      )}
    </>
  );
}

function Into({ family, note, here }: { family: Family; note: string; here?: () => void }) {
  return (
    <div className="into">
      <a href={`/family/${family.id}`} onClick={(e) => plain(e) && go(`/family/${family.id}`)}>
        <img src={`/land/${family.landscape}-small.svg`} alt="" width={52} height={52} />
        <span>
          <b>{familyName(family)}</b>
          <small>{note}</small>
        </span>
      </a>
      {here && <button className="button light" aria-label={`Open the ${family.surname} family in this tree`} onClick={here}>Open here</button>}
    </div>
  );
}

// Every drawn face for a man or a woman, at their age and in their colours
function Faces({ person, gender }: { person: Person; gender: "male" | "female" }) {
  const now = styleOf(gender === person.gender ? person : { id: person.id, avatar: null });
  return (
    <fieldset>
      <legend>Drawn face</legend>
      {person.photo && <small>Their photo is shown instead, for as long as they have one.</small>}
      <div className={`faces ${gender}`}>
        {Array.from({ length: styleCount(gender) }, (_, i) => (
          <label key={i}>
            <input type="radio" name="avatar" value={i} defaultChecked={i === now} aria-label={`Face ${i + 1}`} />
            <svg viewBox="0 9 84 84" aria-hidden="true"><Face person={{ ...person, gender, avatar: i }} /></svg>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function EditPerson({ person, graph, can, close, setMode }: Parts & { person: Person }) {
  const name = nameOf(person);
  const [life, setLife] = useState(person.lifeStatus);
  const [gender, setGender] = useState(person.gender);
  const families = graph.families.filter((f) => f.id === person.homeFamilyId || can.addTo.includes(f.id));
  return (
    <>
      <h2 tabIndex={-1}>Edit {name}</h2>
      <ActionForm action={updatePerson.bind(null, person.id)} button="Save" done={() => setMode("read")}>
        <label>
          Name at birth
          <input name="name" defaultValue={person.birthName} autoComplete="off" required />
        </label>
        <label>
          Name now
          <input name="currentName" defaultValue={person.currentName ?? ""} autoComplete="off" />
          <small>Only if it changed, such as after marriage</small>
        </label>
        <label>
          Nickname
          <input name="nickname" defaultValue={person.nickname ?? ""} autoComplete="off" />
        </label>
        <label>
          Gender
          <select name="gender" value={gender ?? ""} onChange={(e) => setGender((e.target.value || null) as Person["gender"])}>
            <option value="">Not recorded</option>
            <option value="male">Man</option>
            <option value="female">Woman</option>
            <option value="other">Other</option>
          </select>
        </label>
        {(gender === "male" || gender === "female") && <Faces key={gender} person={person} gender={gender} />}
        <Choices legend="They are" name="life" value={life} change={(v) => setLife(v as Person["lifeStatus"])} options={[...living, { value: "unknown", label: "Not known" }]} />
        <DateFields legend="Born" name="birth" value={person.birth} />
        <PlaceField name="birth-place" label="Where they were born" value={person.birthPlace} places={graph.places} admin={can.care.admin} />
        {life === "deceased" && (
          <>
            <DateFields legend="Lived until" name="death" value={person.death} />
            <PlaceField name="death-place" label="Where they passed away" value={person.deathPlace} places={graph.places} admin={can.care.admin} />
          </>
        )}
        <Picker
          name="family"
          label="Family they were born into"
          hint="Type a surname"
          start={person.homeFamilyId ?? ""}
          items={[{ id: "", label: "Not known", always: true }, ...families.map((f) => familyItem(f))]}
        />
        <label>
          Order among brothers and sisters
          <input name="order" inputMode="numeric" maxLength={2} defaultValue={person.birthOrder ?? ""} />
          <small>Only needed when birth years are missing. 1 is the eldest.</small>
        </label>
        <label>
          About them
          <textarea name="bio" rows={4} defaultValue={person.bio ?? ""} />
        </label>
      </ActionForm>
      <Back setMode={setMode} />
      <footer>
        {graph.parents(person.id).map((p) => (
          <ActionForm
            key={p.id}
            action={unlinkParent.bind(null, person.id, p.id)}
            button={`${nameOf(p)} is not their parent`}
            ask={`Remove ${nameOf(p)} as a parent of ${name}? Both people stay on the site.`}
            quiet
          />
        ))}
        <ActionForm action={removePerson.bind(null, person.id)} button="Remove from the tree" ask={`Remove ${name} from the tree? Their record stays in the database.`} done={close} quiet />
        {can.care.admin && (
          <details className="erase">
            <summary>Delete permanently</summary>
            <ActionForm action={erasePerson.bind(null, person.id)} button="Delete permanently" done={close}>
              <p>This erases {name}, their dates and events, their marriages and their links to parents. Photos and stories stay, without their name. It can’t be undone.</p>
              <label>
                Type {name} to confirm
                <input name="confirm" autoComplete="off" required />
              </label>
            </ActionForm>
          </details>
        )}
      </footer>
    </>
  );
}

function MarriagePanel({ marriage: m, mode, graph, familyId, can, hrefOf, wedding, land, setMode, full, openHere, canOpen }: Parts & { marriage: Marriage; mode: Mode }) {
  const pair = [m.a, m.b].map((id) => graph.person(id)!).sort((a, b) => Number(a.gender === "female") - Number(b.gender === "female"));
  const names = pair.map(nameOf).join(" and ");
  if (mode === "edit")
    return (
      <>
        <h2 tabIndex={-1}>{names}</h2>
        <ActionForm action={updateMarriage.bind(null, m.id)} button="Save" done={() => setMode("read")}>
          <DateFields legend="Married" name="date" value={m.date} />
          <PlaceField name="place" label="Where" value={m.place} places={graph.places} admin={can.care.admin} />
          <Choices
            legend="They are"
            name="status"
            value={m.status}
            options={[{ value: "current", label: "Married" }, { value: "divorced", label: "Separated" }, { value: "unknown", label: "Not known" }]}
          />
        </ActionForm>
        <Back setMode={setMode} />
        <footer>
          <ActionForm action={deleteMarriage.bind(null, m.id)} button="Delete marriage" ask="Delete this marriage? Both people stay on the site." done={() => go(`/family/${familyId}?person=${m.a}`)} quiet />
        </footer>
      </>
    );
  const children = graph.children(m.a).filter((c) => graph.parents(c.id).some((p) => p.id === m.b));
  const homes = pair.flatMap((p) => (p.homeFamilyId !== familyId ? (graph.family(p.homeFamilyId) ?? []) : []));
  const mayEdit = can.edit.includes(m.id);
  const photos = graph.photosOf(m.a, m.b);
  const stories = graph.storiesOf(m.a, m.b);
  const about = (
    <>
      {(m.date || m.place) && <p>Married {whenWhere(m.date, m.place)}.</p>}
      {!full && <More href={`${wedding(m.id)}&full`} about="them" photos={photos.length} stories={stories.length} events={0} />}
      <dl className="kin">
        <dt>Couple</dt>
        <dd>{pair.map((p) => <Chip key={p.id} person={p} note={lifespan(p)} hrefOf={hrefOf} />)}</dd>
        {children.length > 0 && <dt>Children</dt>}
        {children.length > 0 && <dd>{children.map((p) => <Chip key={p.id} person={p} note={lifespan(p)} hrefOf={hrefOf} />)}</dd>}
      </dl>
      {homes.map((f) => <Into key={f.id} family={f} note="Joined by this marriage" here={canOpen(f.id) ? () => openHere(f.id, m.a) : undefined} />)}
      {mayEdit && (
        <footer>
          <button className="button light" onClick={() => setMode("edit")}>Edit marriage</button>
        </footer>
      )}
    </>
  );
  return (
    <>
      <header className="two">
        <Scene land={land} full={full} />
        <div className="pair">
          <Frame person={pair[0]} />
          <Rings apart={m.status === "divorced"} />
          <Frame person={pair[1]} />
        </div>
        <h2 tabIndex={-1}>{names}</h2>
      </header>
      {full ? (
        <div className="cols">
          <div>{about}</div>
          <div>
            <Gallery title="Photos" photos={photos} />
            <Stories {...{ stories, graph, can, hrefOf }} edit={(id) => setMode(`story:${id}`)} />
            <Remember about="them" empty={!photos.length && !stories.length} mayEdit={mayEdit} setMode={setMode} />
          </div>
        </div>
      ) : (
        about
      )}
    </>
  );
}

function FamilyPanel({ family, mode, graph, can, hrefOf, land, setMode, full, openHere, canOpen }: Parts & { family: Family; mode: Mode }) {
  const born = graph.people.filter((p) => p.homeFamilyId === family.id);
  if (mode === "edit")
    return (
      <>
        <h2 tabIndex={-1}>Edit family</h2>
        <ActionForm action={updateFamily.bind(null, family.id)} button="Save" done={() => setMode("read")}>
          <FamilyFields family={family} places={graph.places} admin={can.care.admin} />
        </ActionForm>
        <Back setMode={setMode} />
        {!born.length && (
          <footer>
            <ActionForm action={deleteFamily.bind(null, family.id)} button="Delete family" ask={`Delete the ${family.surname} family?`} quiet />
          </footer>
        )}
      </>
    );
  if (mode === "owners")
    return (
      <>
        <ManageOwners family={family} can={can} />
        <button type="button" className="link" onClick={() => setMode("read")}>Done</button>
      </>
    );
  const mayEdit = can.families.includes(family.id);
  const joined = graph.allMarriages.flatMap((m) => {
    const pair = [graph.person(m.a)!, graph.person(m.b)!];
    const other = pair.find((p) => p.homeFamilyId !== family.id);
    const theirs = graph.family(other?.homeFamilyId ?? null);
    return theirs && pair.some((p) => p.homeFamilyId === family.id) ? [{ id: m.id, theirs, near: pair.find((p) => p.homeFamilyId === family.id)!.id, note: pair.map(nameOf).join(" and ") }] : [];
  });
  const photos = graph.familyPhotos(family.id);
  const stories = graph.familyStories(family.id);
  const events = graph.eventsOf(family.id);
  return (
    <>
      <header>
        <Scene land={land} full={full} />
        <div>
          <h2 tabIndex={-1}>{familyName(family)}</h2>
          {family.origin && <p>{family.origin}</p>}
        </div>
      </header>
      <div className={full ? "cols" : undefined}>
        <div>
          <p>{born.length === 1 ? "1 person so far was" : `${born.length} people so far were`} born into this family.</p>
          {family.from && <p>They come from {wholePlace(family.from)}.</p>}
          <LookedAfter family={family} can={can} />
          {!full && <More href={`/family/${family.id}?about&full`} about="the family" photos={photos.length} stories={stories.length} events={events.length} />}
          {joined.length > 0 && <h3>Joined by marriage</h3>}
          {joined.map((j) => <Into key={j.id} family={j.theirs} note={j.note} here={canOpen(j.theirs.id) ? () => openHere(j.theirs.id, j.near) : undefined} />)}
          {mayEdit && (
            <footer>
              <button className="button light" onClick={() => setMode("edit")}>Edit family</button>
              <button className="link" onClick={() => setMode("owners")}>Manage owners</button>
            </footer>
          )}
        </div>
        {full && (
          <div>
            <FamilyHistory familyId={family.id} graph={graph} edit={mayEdit ? (id) => setMode(`event:${id}`) : undefined} />
            <Stories {...{ stories, graph, can, hrefOf }} edit={(id) => setMode(`story:${id}`)} />
            <Remember about="this family" empty={!photos.length && !stories.length && !events.length} mayEdit={mayEdit} setMode={setMode} />
          </div>
        )}
      </div>
    </>
  );
}

// Shown on the empty land of a new family
export function FirstPerson({ family, allowed }: { family: Family; allowed: boolean }) {
  return (
    <div className="sheet begin">
      <h2>{allowed ? "Add the first person" : "This tree is just beginning"}</h2>
      {allowed && (
        <>
          <p>Start with anyone born into the {family.surname} family. You can add their parents and children next.</p>
          <ActionForm action={addFirstPerson.bind(null, family.id)} button="Add person">
            <label>
              Name
              <input name="name" autoComplete="off" required />
            </label>
            <Choices legend="They are a" name="gender" options={[{ value: "male", label: "Man" }, { value: "female", label: "Woman" }]} />
            <Choices legend="They are" name="life" options={living} />
          </ActionForm>
        </>
      )}
    </div>
  );
}
