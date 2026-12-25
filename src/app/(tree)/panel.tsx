"use client";

import { useEffect, useRef, useState } from "react";
import { ActionForm } from "@/components/action-form";
import { BackButton } from "@/components/back";
import { FamilyFields } from "@/components/family-form";
import { useT } from "@/components/language";
import { Choices, DateFields, living, PlaceField } from "@/components/fields";
import { lifespan, type LooseDate, showDate, yearOf } from "@/lib/dates";
import { vignette } from "@/lib/draw-land";
import { relation, spouseWord } from "@/lib/kin";
import { type Landscape, landscapes } from "@/lib/landscapes";
import { type Key, listOf, type T } from "@/lib/language";
import { type Family, familyName, type Graph, type Marriage, nameOf, onlyPortrait, type Person, type Photo, type Place, wholePlace } from "@/lib/world";
import { addFirstPerson, deleteFamily, updateFamily } from "@/app/family/actions";
import { deleteMarriage, updateMarriage } from "@/app/family/marriage-actions";
import { addRelative, erasePerson, removePerson, unlinkParent, updatePerson } from "@/app/family/person-actions";
import { FamilyScene, Homes, Span, useGenerations } from "./family-scene";
import { Face, styleCount, styleOf } from "./face";
import { Folk } from "./folk";
import { Frame, Rings } from "./frame";
import { petals } from "./petals";
import { HomeField } from "./home-field";
import { historyOf, Journey, lifeOf, Thread } from "./life";
import { type About, EventForm, PhotoForm, StoryForm } from "./memory-forms";
import { Album, latest, Shot } from "./photos";
import { LookedAfter, ManageOwners } from "./owners";
import { RelativeForm } from "./relative-form";
import { go, goBack, plain } from "./shell";
import { ProfileForm } from "./profile-form";
import { type Ask, Question } from "./question";
import { Related } from "./related";
import { Stories } from "./stories";
import { bothPhotos, ThenNow } from "./then-now";
import { type Tile, Tiles } from "./tiles";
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
  print?: () => void; // not while the tree is still empty
  trace: (ids: string[] | null) => void; // lights up a line of people in the tree
};
// Reading, or the form that is open: "event", "photo" and "story" add one, "event:id" and "story:id" change it
type Mode = "read" | "edit" | "add" | "face" | "young" | "kin" | "owners" | "photo" | "event" | "story" | `event:${string}` | `story:${string}`;

export function Panel(props: Props) {
  const { target, graph, familyId, full, close } = props;
  const t = useT();
  const [mode, setMode] = useState<Mode>("read");
  const box = useRef<HTMLElement>(null);
  const start = useRef<string>(undefined); // the box a question leads to
  useEffect(() => {
    if (!full) return;
    const window = box.current as HTMLDialogElement;
    window.showModal();
    return () => window.close();
  }, [full]);
  useEffect(() => {
    if (box.current!.querySelector(".tale[open]")) return; // a story was opened from the tree
    box.current!.scrollTop = 0;
    const field = start.current && box.current!.querySelector(`[name="${start.current}"]`);
    start.current = undefined;
    // A place is sent by a hidden box beside the one people type in
    const input = field && (field.matches("[type=hidden]") ? field.closest(".where")! : field.parentElement!).querySelector<HTMLElement>("input:not([type=hidden]), textarea");
    if (input) input.scrollIntoView({ block: "center" });
    (input || box.current!.querySelector("h2")!).focus({ preventScroll: true });
  }, [mode]);
  function answer(ask: Ask) {
    if ("wedding" in ask) return go(parts.wedding(ask.wedding));
    start.current = ask.field;
    setMode(ask.mode);
  }

  function addPhotos(id: string) {
    start.current = "photos";
    setMode(`event:${id}`);
  }

  const home = target.kind === "person" ? target.person.homeFamilyId : target.kind === "marriage" ? graph.person(target.marriage.a)!.homeFamilyId : target.family.id;
  const land = graph.family(home ?? familyId)!.landscape;
  // From the big window, people and marriages open in the big window too
  const more = full ? "&full" : "";
  const parts = { ...props, land, setMode, answer, addPhotos, hrefOf: (id: string) => props.hrefOf(id) + more, wedding: (id: string) => `/family/${familyId}?marriage=${id}${more}` };
  const memory = !["read", "edit", "add", "face", "young", "kin", "owners"].includes(mode);
  const style = { "--deep": landscapes[land].deep } as React.CSSProperties;
  // The strip with Back and Close is clear over the land, and paper over the words
  const scrolled = (e: React.UIEvent<HTMLElement>) => e.target === e.currentTarget && e.currentTarget.toggleAttribute("data-low", e.currentTarget.scrollTop > 60);
  const inside = (
    <>
      <div className="bar">
        <BackButton back={() => (mode === "read" ? goBack(close) : setMode("read"))} />
        <button className="pill shut" onClick={close}>{t("Close")}</button>
      </div>
      {memory && <MemoryForm {...parts} mode={mode} />}
      {target.kind === "person" && mode === "read" && <ReadPerson {...parts} person={target.person} />}
      {target.kind === "person" && mode === "edit" && <EditPerson {...parts} person={target.person} />}
      {target.kind === "person" && (mode === "face" || mode === "young") && (
        <>
          <h2 tabIndex={-1}>{t(mode === "young" ? "{name} when young" : "Photo of {names}", { name: nameOf(target.person), names: nameOf(target.person) })}</h2>
          <ProfileForm young={mode === "young"} person={target.person} name={nameOf(target.person).split(" ")[0]} photos={graph.photosOf(target.person.id)} old={!!onlyPortrait(graph, target.person.id, mode === "young" ? target.person.youngId : target.person.photoId)} done={() => setMode("read")} />
          <Back setMode={setMode} />
        </>
      )}
      {target.kind === "person" && mode === "kin" && (
        <>
          <h2 tabIndex={-1}>{t("How are we related?")}</h2>
          <Related {...parts} person={target.person} />
        </>
      )}
      {target.kind === "person" && mode === "add" && (
        <>
          <h2 tabIndex={-1}>{t("Add family member")}</h2>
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
            admin={props.can.care.admin}
          />
          <Back setMode={setMode} />
        </>
      )}
      {target.kind === "marriage" && !memory && <MarriagePanel {...parts} marriage={target.marriage} mode={mode} />}
      {target.kind === "family" && !memory && <FamilyPanel {...parts} family={target.family} mode={mode} />}
    </>
  );
  if (!full) return <aside ref={box} className="panel" onScroll={scrolled} aria-label={t("Details")} style={style}>{inside}</aside>;
  return (
    <dialog
      ref={box as React.RefObject<HTMLDialogElement>}
      className="panel full"
      onScroll={scrolled}
      aria-label={t("Details")}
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

const memoryTitles: Record<string, [add: Key, edit: Key]> = {
  event: ["Add an event", "Edit an event"],
  photo: ["Add a photo", "Edit photo"],
  story: ["Add a story", "Edit a story"],
};

function MemoryForm({ target, graph, can, mode, setMode }: Parts & { mode: Mode }) {
  const t = useT();
  const [what, id] = mode.split(":");
  const done = () => setMode("read");
  const about: About = { kind: target.kind, id: target.kind === "person" ? target.person.id : target.kind === "marriage" ? target.marriage.id : target.family.id };
  const people = target.kind === "person" ? [target.person.id] : target.kind === "marriage" ? [target.marriage.a, target.marriage.b] : [];
  const event = id ? graph.eventsOf(about.id).find((e) => e.id === id) : undefined;
  const story = id ? [...graph.familyStories(about.id), ...graph.storiesOf(...people)].find((s) => s.id === id) : undefined;
  return (
    <>
      <h2 tabIndex={-1}>{t(memoryTitles[what][id ? 1 : 0])}</h2>
      {what === "event" && <EventForm {...{ about, event, graph, can, done }} />}
      {what === "photo" && <PhotoForm {...{ about, graph, people, can, done }} />}
      {what === "story" && <StoryForm {...{ about, story, graph, people, done }} />}
      <Back setMode={setMode} />
    </>
  );
}

type Parts = Props & { land: Landscape; setMode: (m: Mode) => void; answer: (ask: Ask) => void; addPhotos: (event: string) => void; wedding: (id: string) => string };

function Back({ setMode }: { setMode: (m: Mode) => void }) {
  const t = useT();
  return <button type="button" className="link" onClick={() => setMode("read")}>{t("Cancel")}</button>;
}

const Scene = ({ land, full }: { land: Landscape; full: boolean }) => (
  <div className="scene-strip" dangerouslySetInnerHTML={{ __html: full ? vignette(land, 1080, 248, 3) : vignette(land, 460, 208, 3) }} />
);

const some = (t: T, n: number, one: Key, many: Key) => (n ? [t(n === 1 ? one : many, { n })] : []);

// Opens the big window, and says what is waiting there
function More({ href, about, photos, stories, events, also }: { href: string; about: string; photos: number; stories: number; events: number; also?: string | null }) {
  const t = useT();
  const waiting = [...some(t, photos, "1 photo", "{n} photos"), ...some(t, stories, "1 story", "{n} stories"), ...some(t, events, "1 event", "{n} events"), ...(also ? [also] : [])];
  return (
    <div className="more">
      <a href={href} className="button" onClick={(e) => plain(e) && go(href)}>{t("More about {about}", { about })}</a>
      {waiting.length > 0 && <small>{waiting.join(", ")}</small>}
    </div>
  );
}

// At the end of the big window
function Remember({ about, empty, mayEdit, setMode }: { about: string; empty: boolean; mayEdit: boolean; setMode: (m: Mode) => void }) {
  const t = useT();
  if (!mayEdit) return empty ? <p className="quiet">{t("Does anyone remember a story about {about}, or have an old photo? Tell the family, so it can live here.", { about })}</p> : null;
  return (
    <section className="remember">
      <h3>{empty ? t("What do you remember about {about}?", { about }) : t("Add to these memories")}</h3>
      <div>
        <button className="button light" onClick={() => setMode("photo")}>{t("Add a photo")}</button>
        <button className="button light" onClick={() => setMode("story")}>{t("Tell a story")}</button>
        <button className="button light" onClick={() => setMode("event")}>{t("Add an event")}</button>
      </div>
    </section>
  );
}

// "19 August 1936 in Lahore, Punjab", or only one of the two
const whenWhere = (t: T, date: LooseDate | null, place: Place | null) =>
  date && place ? t("{date} in {place}", { date: showDate(date, t), place: wholePlace(place) }) : date ? showDate(date, t) : place ? t("in {place}", { place: wholePlace(place) }) : "";

function age({ birth, death }: Person, t: T) {
  if (!birth || !death || birth.precision === "approximate" || death.precision === "approximate") return "";
  const exact = birth.precision === "exact" && death.precision === "exact";
  const years = Number(death.date.slice(0, 4)) - Number(birth.date.slice(0, 4)) - (exact && death.date.slice(5) < birth.date.slice(5) ? 1 : 0);
  return years > 0 ? t(exact ? ", to the age of {years}" : ", to the age of about {years}", { years }) : "";
}

function ReadPerson({ person, addPhotos, graph, familyId, you, can, hrefOf, wedding, land, setMode, answer, full, openHere, canOpen }: Parts & { person: Person }) {
  const t = useT();
  const name = nameOf(person);
  const parents = graph.parents(person.id);
  const children = graph.children(person.id);
  const marriages = graph.marriages(person.id);
  const rel = relation(graph, you, person.id, t);
  const known = [person.currentName && t("Born {name}", { name: person.birthName }), person.nickname && t(person.currentName ? "known as {name}" : "Known as {name}", { name: person.nickname })].filter(Boolean).join(", ");
  const facts = [
    (person.birth || person.birthPlace) && t("Born {when}.", { when: whenWhere(t, person.birth, person.birthPlace) }),
    person.death ? t("Lived until {when}{age}.", { when: whenWhere(t, person.death, person.deathPlace), age: age(person, t) }) : person.deathPlace ? t("Passed away in {place}.", { place: wholePlace(person.deathPlace) }) : person.lifeStatus === "deceased" && t("Remembered with love."),
    person.livesIn && t("Currently in {place}.", { place: wholePlace(person.livesIn) }),
  ].filter(Boolean);
  const other = person.homeFamilyId !== familyId ? graph.family(person.homeFamilyId) : undefined;
  const mayEdit = can.edit.includes(person.id);
  const first = name.split(" ")[0];
  const photos = graph.albumOf(person.id);
  const stories = graph.storiesOf(person.id);
  const events = graph.eventsOf(person.id);
  const word = (p: Person, m: Key, f: Key, n: Key) => t(p.gender === "male" ? m : p.gender === "female" ? f : n);
  const siblings = [...new Set(parents.flatMap((p) => graph.children(p.id)))].filter((p) => p.id !== person.id);
  const both = bothPhotos(person, graph);
  const life = lifeOf({ person, graph, hrefOf, wedding }, t);
  const words = (
    <>
      {facts.length > 0 && <p>{facts.join(" ")}</p>}
      {person.bio && <p className="bio">{person.bio}</p>}
    </>
  );
  const people = (
    <div className="folks">
      <Folk title={t("Parents")} people={parents.map((p) => ({ person: p, note: word(p, "Father", "Mother", "Parent") }))} hrefOf={hrefOf} />
      <Folk
        title={t("Married")}
        people={marriages.map((m) => {
          const partner = graph.partner(m, person.id);
          const href = wedding(m.id);
          const text = m.date ? t("Married {year}", { year: yearOf(m.date, t) }) : t(m.status === "divorced" ? "Once married" : spouseWord(partner.gender));
          return { person: partner, note: <a href={href} onClick={(e) => plain(e) && go(href)}>{text}</a> };
        })}
        hrefOf={hrefOf}
      />
      <Folk title={t("Children")} people={children.map((p) => ({ person: p, note: word(p, "Son", "Daughter", "Child") }))} hrefOf={hrefOf} />
      <Folk title={t("Brothers and sisters")} people={siblings.map((p) => ({ person: p, note: p.birth && yearOf(p.birth, t) }))} hrefOf={hrefOf} />
    </div>
  );
  const into = other && <Into family={other} note={t("Where {name} was born", { name: first })} here={canOpen(other.id) ? () => openHere(other.id, person.id) : undefined} />;
  const deeds = (
    <Tiles
      tiles={[
        ...(mayEdit
          ? ([
              { icon: "person", label: t("Add family member"), act: () => setMode("add") },
              { icon: "photo", label: t("Add photo"), act: () => setMode("photo") },
              { icon: "edit", label: t("Edit details"), act: () => setMode("edit") },
              { icon: "story", label: t("Tell a story"), act: () => setMode("story") },
              { icon: "event", label: t("Add an event"), act: () => setMode("event") },
            ] satisfies Tile[])
          : []),
        { icon: "kin", label: t("How are we related?"), act: () => setMode("kin") },
      ]}
    />
  );
  const question = mayEdit && <Question key={person.id} person={person} graph={graph} open={answer} />;
  return (
    <>
      <header>
        <Scene land={land} full={full} />
        {mayEdit ? (
          <button className="portrait" aria-label={t(person.photo ? "Change the photo of {name}" : "Add the photo of {name}", { name })} onClick={() => setMode("face")}>
            <Frame person={person} />
            <span>
              <svg viewBox="0 0 20 16" aria-hidden="true"><path d="M7 1.5h6l1.4 2.2H18q1 0 1 1V14q0 1-1 1H2q-1 0-1-1V4.7q0-1 1-1h3.6z" /><circle cx="10" cy="9" r="3.3" /></svg>
              {t(person.photo ? "Change" : "Add photo")}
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
        <>
          <div className="lede">
            <div>{words}</div>
          </div>
          {deeds}
          <Album photos={photos} />
          {life.places.length > 0 && <h3>{t("Places")}</h3>}
          {life.places.length > 0 && <Journey places={life.places} />}
          <div className={life.more || both ? "cols" : undefined}>
            {(life.more || both) && (
              <div>
                {life.more && <h3>{t("Life")}</h3>}
                {life.more && <Thread {...life} addPhotos={addPhotos} edit={mayEdit ? (id) => setMode(`event:${id}`) : undefined} />}
                {both && <h3>{t("Then and now")}</h3>}
                <ThenNow person={person} graph={graph} />
                {both && mayEdit && <button className="link little" onClick={() => setMode("young")}>{t("Change the young photo")}</button>}
              </div>
            )}
            <div>
              {people}
              {into}
              {mayEdit && person.photo && !both && <button className="link little" onClick={() => setMode("young")}>{t("Add a young photo, to see then and now")}</button>}
            </div>
          </div>
          <Stories {...{ stories, graph, can, hrefOf }} except={person.id} edit={(id) => setMode(`story:${id}`)} />
          <div className="ends">
            <Remember about={first} empty={!photos.length && !stories.length && !events.length} mayEdit={mayEdit} setMode={setMode} />
            {question}
          </div>
        </>
      ) : (
        <>
          {words}
          {deeds}
          <Glance photos={photos} />
          <More href={`${hrefOf(person.id)}&full`} about={first} photos={photos.length} stories={stories.length} events={events.length} also={both && t("Then and now")} />
          {people}
          {into}
          {question}
        </>
      )}
    </>
  );
}

// The latest few photos, beside the tree
const Glance = ({ photos }: { photos: Photo[] }) => (photos.length ? <div className="glance">{latest(photos).slice(0, 4).map((p) => <Shot key={p.id} photo={p} />)}</div> : null);

function Into({ family, note, here }: { family: Family; note: string; here?: () => void }) {
  const t = useT();
  return (
    <div className="into">
      <a href={`/family/${family.id}`} onClick={(e) => plain(e) && go(`/family/${family.id}`)}>
        <img src={`/land/${family.landscape}-small.svg`} alt="" width={52} height={52} />
        <span>
          <b>{familyName(family, t)}</b>
          <small>{note}</small>
        </span>
      </a>
      {here && <button className="unfold" aria-label={t("Open the {surname} family in this tree", { surname: family.surname })} data-tip={t("Open in this tree")} onClick={here}>+</button>}
    </div>
  );
}

// Every drawn face for a man or a woman, at their age and in their colours
function Faces({ person, gender }: { person: Person; gender: "male" | "female" }) {
  const t = useT();
  const now = styleOf(gender === person.gender ? person : { id: person.id, avatar: null });
  return (
    <fieldset>
      <legend>{t("Drawn face")}</legend>
      {person.photo && <small>{t("Their photo is shown instead, for as long as they have one.")}</small>}
      <div className={`faces ${gender}`}>
        {Array.from({ length: styleCount(gender) }, (_, i) => (
          <label key={i}>
            <input type="radio" name="avatar" value={i} defaultChecked={i === now} aria-label={t("Face {n}", { n: i + 1 })} />
            <svg viewBox="0 9 84 84" aria-hidden="true"><Face person={{ ...person, gender, avatar: i }} /></svg>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function EditPerson({ person, graph, can, close, setMode }: Parts & { person: Person }) {
  const name = nameOf(person);
  const t = useT();
  const [life, setLife] = useState(person.lifeStatus);
  const [gender, setGender] = useState(person.gender);
  const families = graph.families.filter((f) => f.id === person.homeFamilyId || can.addTo.includes(f.id));
  return (
    <>
      <h2 tabIndex={-1}>{t("Edit {name}", { name })}</h2>
      <ActionForm action={updatePerson.bind(null, person.id)} button={t("Save")} done={() => setMode("read")}>
        <label>
          {t("Name at birth")}
          <input name="name" defaultValue={person.birthName} autoComplete="off" required />
        </label>
        <label>
          {t("Name now")}
          <input name="currentName" defaultValue={person.currentName ?? ""} autoComplete="off" />
          <small>{t("Only if it changed, such as after marriage")}</small>
        </label>
        <label>
          {t("Nickname")}
          <input name="nickname" defaultValue={person.nickname ?? ""} autoComplete="off" />
        </label>
        <label>
          {t("Gender")}
          <select name="gender" value={gender ?? ""} onChange={(e) => setGender((e.target.value || null) as Person["gender"])}>
            <option value="">{t("Not recorded")}</option>
            <option value="male">{t("Man")}</option>
            <option value="female">{t("Woman")}</option>
            <option value="other">{t("Other")}</option>
          </select>
        </label>
        {(gender === "male" || gender === "female") && <Faces key={gender} person={person} gender={gender} />}
        <Choices legend={t("They are")} name="life" value={life} change={(v) => setLife(v as Person["lifeStatus"])} options={[...living(t), { value: "unknown", label: t("Not known") }]} />
        <DateFields legend={t("Born")} name="birth" value={person.birth} />
        <PlaceField name="birth-place" label={t("Where they were born")} value={person.birthPlace} places={graph.places} admin={can.care.admin} />
        {life === "living" && <PlaceField name="home-place" label={t("Where they live now")} value={person.livesIn} places={graph.places} admin={can.care.admin} />}
        {life === "deceased" && (
          <>
            <DateFields legend={t("Lived until")} name="death" value={person.death} />
            <PlaceField name="death-place" label={t("Where they passed away")} value={person.deathPlace} places={graph.places} admin={can.care.admin} />
          </>
        )}
        <HomeField admin={can.care.admin} families={families} start={person.homeFamilyId ?? ""} />
        <label>
          {t("Order among brothers and sisters")}
          <input name="order" inputMode="numeric" maxLength={2} defaultValue={person.birthOrder ?? ""} />
          <small>{t("Only needed when birth years are missing. 1 is the eldest.")}</small>
        </label>
        <label>
          {t("About them")}
          <textarea name="bio" rows={4} defaultValue={person.bio ?? ""} />
        </label>
      </ActionForm>
      <Back setMode={setMode} />
      <footer>
        {graph.parents(person.id).map((p) => (
          <ActionForm
            key={p.id}
            action={unlinkParent.bind(null, person.id, p.id)}
            button={t("{name} is not their parent", { name: nameOf(p) })}
            said={t("Removed")}
            ask={t("Remove {parent} as a parent of {name}? Both people stay on the site.", { parent: nameOf(p), name })}
            quiet
          />
        ))}
        <ActionForm action={removePerson.bind(null, person.id)} button={t("Remove from the tree")} said={t("Removed")} ask={t("Remove {name} from the tree? Their record stays in the database.", { name })} done={close} quiet />
        {can.care.admin && (
          <details className="erase">
            <summary>{t("Delete permanently")}</summary>
            <ActionForm action={erasePerson.bind(null, person.id)} button={t("Delete permanently")} said={t("Deleted")} done={close}>
              <p>{t("This erases {name}, their dates and events, their marriages and their links to parents. Photos and stories stay, without their name. It can’t be undone.", { name })}</p>
              <label>
                {t("Type {name} to confirm", { name })}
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
  const t = useT();
  const pair = [m.a, m.b].map((id) => graph.person(id)!).sort((a, b) => Number(a.gender === "female") - Number(b.gender === "female"));
  const names = listOf(pair.map(nameOf), t);
  if (mode === "edit")
    return (
      <>
        <h2 tabIndex={-1}>{names}</h2>
        <ActionForm action={updateMarriage.bind(null, m.id)} button={t("Save")} done={() => setMode("read")}>
          <DateFields legend={t("Married")} name="date" value={m.date} />
          <PlaceField name="place" label={t("Where")} value={m.place} places={graph.places} admin={can.care.admin} />
          <Choices
            legend={t("They are")}
            name="status"
            value={m.status}
            options={[{ value: "current", label: t("Married|status") }, { value: "divorced", label: t("Separated") }, { value: "unknown", label: t("Not known") }]}
          />
          {pair.filter((p) => !p.homeFamilyId && can.edit.includes(p.id)).map((p) => (
            <HomeField key={p.id} admin={can.care.admin} id={`-${p.id}`} label={t("Family {name} was born into", { name: nameOf(p) })} families={graph.families.filter((f) => can.addTo.includes(f.id))} />
          ))}
        </ActionForm>
        <Back setMode={setMode} />
        <footer>
          <ActionForm action={deleteMarriage.bind(null, m.id)} button={t("Delete marriage")} ask={t("Delete this marriage? Both people stay on the site.")} done={() => go(`/family/${familyId}?person=${m.a}`)} quiet />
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
      {(m.date || m.place) && <p>{t("Married {when}.", { when: whenWhere(t, m.date, m.place) })}</p>}
      {mayEdit && (
        <Tiles
          tiles={[
            { icon: "edit", label: t("Edit marriage"), act: () => setMode("edit") },
            { icon: "photo", label: t("Add photo"), act: () => setMode("photo") },
            { icon: "story", label: t("Tell a story"), act: () => setMode("story") },
          ]}
        />
      )}
      {!full && <Glance photos={photos} />}
      {!full && <More href={`${wedding(m.id)}&full`} about={t("them")} photos={photos.length} stories={stories.length} events={0} />}
      <div className="folks">
        <Folk title={t("Couple")} people={pair.map((p) => ({ person: p, note: lifespan(p, t) }))} hrefOf={hrefOf} />
        <Folk title={t("Children")} people={children.map((p) => ({ person: p, note: lifespan(p, t) }))} hrefOf={hrefOf} />
      </div>
      {homes.map((f) => <Into key={f.id} family={f} note={t("Joined by this marriage")} here={canOpen(f.id) ? () => openHere(f.id, m.a) : undefined} />)}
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
            {photos.length > 0 && <h3>{t("Photos")}</h3>}
            <Album photos={photos} />
            <Stories {...{ stories, graph, can, hrefOf }} edit={(id) => setMode(`story:${id}`)} />
            <Remember about={t("them")} empty={!photos.length && !stories.length} mayEdit={mayEdit} setMode={setMode} />
          </div>
        </div>
      ) : (
        about
      )}
    </>
  );
}

function FamilyPanel({ family, print, addPhotos, mode, graph, can, hrefOf, land, setMode, full }: Parts & { family: Family; mode: Mode }) {
  const t = useT();
  const born = graph.people.filter((p) => p.homeFamilyId === family.id);
  const rows = useGenerations(graph, family.id);
  if (mode === "edit")
    return (
      <>
        <h2 tabIndex={-1}>{t("Edit family")}</h2>
        <ActionForm action={updateFamily.bind(null, family.id)} button={t("Save")} done={() => setMode("read")}>
          <FamilyFields family={family} places={graph.places} admin={can.care.admin} />
        </ActionForm>
        <Back setMode={setMode} />
        {!born.length && (
          <footer>
            <ActionForm action={deleteFamily.bind(null, family.id)} button={t("Delete family")} ask={t("Delete the {surname} family?", { surname: family.surname })} quiet />
          </footer>
        )}
      </>
    );
  if (mode === "owners")
    return (
      <>
        <ManageOwners family={family} can={can} />
        <button type="button" className="link" onClick={() => setMode("read")}>{t("Done")}</button>
      </>
    );
  const mayEdit = can.families.includes(family.id);
  const photos = graph.familyPhotos(family.id);
  const stories = graph.familyStories(family.id);
  const events = graph.eventsOf(family.id);
  const title = (
    <>
      <h2 tabIndex={-1}>{familyName(family, t)}</h2>
      {family.origin && <p>{family.origin}</p>}
    </>
  );
  const words = (
    <>
      <p>
        {family.from && `${t("They come from {place}.", { place: wholePlace(family.from) })} `}
        {t(born.length === 1 ? "1 person so far was born into this family." : "{n} people so far were born into this family.", { n: born.length })}{" "}
        <Span rows={rows} />
      </p>
      <LookedAfter family={family} can={can} />
    </>
  );
  const tiles: Tile[] = [
    ...(mayEdit
      ? ([
          { icon: "photo", label: t("Add photo"), act: () => setMode("photo") },
          { icon: "story", label: t("Tell a story"), act: () => setMode("story") },
          { icon: "event", label: t("Add an event"), act: () => setMode("event") },
          { icon: "edit", label: t("Edit family"), act: () => setMode("edit") },
          { icon: "owners", label: t("Who can edit"), act: () => setMode("owners") },
        ] satisfies Tile[])
      : []),
    ...(print ? [{ icon: "print", label: t("Print the tree"), act: print } satisfies Tile] : []),
  ];
  const deeds = tiles.length > 0 && <Tiles tiles={tiles} />;
  if (!full)
    return (
      <>
        <header>
          <Scene land={land} full={full} />
          <div>{title}</div>
        </header>
        {words}
        {deeds}
        <Glance photos={photos} />
        <More href={`/family/${family.id}?about&full`} about={t("the family")} photos={photos.length} stories={stories.length} events={events.length} />
      </>
    );
  const history = historyOf(family.id, graph);
  return (
    <>
      <FamilyScene family={family}>{title}</FamilyScene>
      <div className="lede">
        <div>{words}</div>
      </div>
      {deeds}
      <Album photos={photos} />
      <div className={history.length ? "cols" : undefined}>
        {history.length > 0 && (
          <div>
            <h3>{t("Family history")}</h3>
            <Thread items={history} color="var(--deep)" addPhotos={addPhotos} edit={mayEdit ? (id) => setMode(`event:${id}`) : undefined} />
          </div>
        )}
        <div>
          <Homes people={rows.flat()} hrefOf={hrefOf} />
        </div>
      </div>
      <Stories {...{ stories, graph, can, hrefOf }} edit={(id) => setMode(`story:${id}`)} />
      <Remember about={t("this family")} empty={!photos.length && !stories.length && !events.length} mayEdit={mayEdit} setMode={setMode} />
    </>
  );
}

// Shown on the empty land of a new family
export function FirstPerson({ family, allowed }: { family: Family; allowed: boolean }) {
  const t = useT();
  return (
    <div className="sheet begin">
      <h2>{t(allowed ? "Add the first person" : "This tree is just beginning")}</h2>
      {allowed && (
        <>
          <p>{t("Start with anyone born into the {surname} family. You can add their parents and children next.", { surname: family.surname })}</p>
          <ActionForm action={addFirstPerson.bind(null, family.id)} button={t("Add person")} said={(form) => t("{name} is now in the tree", { name: String(form.get("name")) })} done={petals}>
            <label>
              {t("Name")}
              <input name="name" autoComplete="off" required />
            </label>
            <Choices legend={t("They are a")} name="gender" options={[{ value: "male", label: t("Man") }, { value: "female", label: t("Woman") }]} />
            <Choices legend={t("They are")} name="life" options={living(t)} />
          </ActionForm>
          <ActionForm action={deleteFamily.bind(null, family.id)} button={t("Delete family")} ask={t("Delete the {surname} family?", { surname: family.surname })} quiet />
        </>
      )}
    </div>
  );
}
