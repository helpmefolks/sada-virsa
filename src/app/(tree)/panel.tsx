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
import { type Family, type Graph, type Marriage, nameOf, type Person } from "@/lib/world";
import { addFirstPerson, deleteFamily, updateFamily } from "@/app/family/actions";
import { deleteMarriage, updateMarriage } from "@/app/family/marriage-actions";
import { addRelative, erasePerson, removePerson, unlinkParent, updatePerson } from "@/app/family/person-actions";
import { Chip } from "./chip";
import { Frame, Rings } from "./frame";
import { FamilyHistory, PersonLife } from "./life";
import { type About, EventForm, PhotoForm, StoryForm } from "./memory-forms";
import { Gallery } from "./photos";
import { LookedAfter, ManageOwners } from "./owners";
import { RelativeForm } from "./relative-form";
import { go, plain } from "./shell";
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
  unfold: (id: string) => void;
};
// Reading, or the form that is open: "event", "photo" and "story" add one, "event:id" and "story:id" change it
type Mode = "read" | "edit" | "add" | "owners" | "photo" | "event" | "story" | `event:${string}` | `story:${string}`;

export function Panel(props: Props) {
  const { target, graph, familyId } = props;
  const [mode, setMode] = useState<Mode>("read");
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    if (box.current!.querySelector(".tale[open]")) return; // a story was opened from the tree
    box.current!.scrollTop = 0;
    box.current!.querySelector("h2")!.focus({ preventScroll: true });
  }, [mode]);

  const home = target.kind === "person" ? target.person.homeFamilyId : target.kind === "marriage" ? graph.person(target.marriage.a)!.homeFamilyId : target.family.id;
  const land = graph.family(home ?? familyId)!.landscape;
  const parts = { ...props, land, setMode };
  const memory = !["read", "edit", "add", "owners"].includes(mode);
  return (
    <aside ref={box} className="panel" aria-label="Details" style={{ "--deep": landscapes[land].deep } as React.CSSProperties}>
      <button className="pill shut" onClick={props.close}>Close</button>
      {memory && <MemoryForm {...parts} mode={mode} />}
      {target.kind === "person" && mode === "read" && <ReadPerson {...parts} person={target.person} />}
      {target.kind === "person" && mode === "edit" && <EditPerson {...parts} person={target.person} />}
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
    </aside>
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
      {what === "event" && <EventForm {...{ about, event, graph, done }} />}
      {what === "photo" && <PhotoForm {...{ about, graph, people, can, done }} />}
      {what === "story" && <StoryForm {...{ about, story, graph, people, done }} />}
      <Back setMode={setMode} />
    </>
  );
}

type Parts = Props & { land: Landscape; setMode: (m: Mode) => void };

const Back = ({ setMode }: { setMode: (m: Mode) => void }) => (
  <button type="button" className="link" onClick={() => setMode("read")}>Cancel</button>
);

const Scene = ({ land }: { land: Landscape }) => <div className="scene-strip" dangerouslySetInnerHTML={{ __html: vignette(land, 460, 150, 3) }} />;

const whenWhere = (date: LooseDate | null, place: string | null) => [date && showDate(date), place && `in ${place}`].filter(Boolean).join(" ");

function age({ birth, death }: Person) {
  if (!birth || !death || birth.precision === "approximate" || death.precision === "approximate") return "";
  const exact = birth.precision === "exact" && death.precision === "exact";
  const years = Number(death.date.slice(0, 4)) - Number(birth.date.slice(0, 4)) - (exact && death.date.slice(5) < birth.date.slice(5) ? 1 : 0);
  return years > 0 ? `, aged ${exact ? "" : "about "}${years}` : "";
}

function ReadPerson({ person, graph, familyId, you, can, hrefOf, land, setMode }: Parts & { person: Person }) {
  const name = nameOf(person);
  const parents = graph.parents(person.id);
  const children = graph.children(person.id);
  const marriages = graph.marriages(person.id);
  const rel = relation(graph, you, person.id);
  const known = [person.currentName && `Born ${person.birthName}`, person.nickname && `${person.currentName ? "known" : "Known"} as ${person.nickname}`].filter(Boolean).join(", ");
  const facts = [
    (person.birth || person.birthPlace) && `Born ${whenWhere(person.birth, person.birthPlace)}.`,
    person.death || person.deathPlace ? `Died ${whenWhere(person.death, person.deathPlace)}${age(person)}.` : person.lifeStatus === "deceased" && "Has died.",
    person.lifeStatus === "unknown" && "Not known if still living.",
  ].filter(Boolean);
  const other = person.homeFamilyId !== familyId ? graph.family(person.homeFamilyId) : undefined;
  const mayEdit = can.edit.includes(person.id);
  const word = (p: Person, m: string, f: string, n: string) => (p.gender === "male" ? m : p.gender === "female" ? f : n);
  return (
    <>
      <header>
        <Scene land={land} />
        <Frame person={person} />
        <div>
          <h2 tabIndex={-1}>{name}</h2>
          {known && <p>{known}</p>}
          {rel && <p className="rel">{rel}</p>}
        </div>
      </header>
      {facts.length > 0 && <p>{facts.join(" ")}</p>}
      {person.bio && <p className="bio">{person.bio}</p>}
      {parents.length + children.length + marriages.length > 0 && (
        <dl className="kin">
          {parents.length > 0 && <dt>Parents</dt>}
          {parents.length > 0 && <dd>{parents.map((p) => <Chip key={p.id} person={p} note={word(p, "Father", "Mother", "Parent")} hrefOf={hrefOf} />)}</dd>}
          {marriages.length > 0 && <dt>Married</dt>}
          {marriages.length > 0 && (
            <dd>
              {marriages.map((m) => {
                const partner = graph.partner(m, person.id);
                const href = `/family/${familyId}?marriage=${m.id}`;
                const text = m.status === "divorced" ? "Divorced" : m.date ? `Married ${yearOf(m.date)}` : spouseWord(partner.gender);
                return <Chip key={m.id} person={partner} note={<a href={href} onClick={(e) => plain(e) && go(href)}>{text}</a>} hrefOf={hrefOf} />;
              })}
            </dd>
          )}
          {children.length > 0 && <dt>Children</dt>}
          {children.length > 0 && <dd>{children.map((p) => <Chip key={p.id} person={p} note={word(p, "Son", "Daughter", "Child")} hrefOf={hrefOf} />)}</dd>}
        </dl>
      )}
      {other && <Into family={other} note={`Where ${name} was born`} />}
      <PersonLife {...{ person, graph, familyId, hrefOf }} edit={mayEdit ? (id) => setMode(`event:${id}`) : undefined} />
      <Stories {...{ graph, can, hrefOf }} stories={graph.storiesOf(person.id)} except={person.id} edit={(id) => setMode(`story:${id}`)} />
      {mayEdit && (
        <footer>
          <button className="button" onClick={() => setMode("add")}>Add a relative</button>
          <button className="link" onClick={() => setMode("photo")}>Add a photo</button>
          <button className="link" onClick={() => setMode("event")}>Add an event</button>
          <button className="link" onClick={() => setMode("story")}>Add a story</button>
          <button className="link" onClick={() => setMode("edit")}>Edit {name}</button>
        </footer>
      )}
    </>
  );
}

function Into({ family, note }: { family: Family; note: string }) {
  return (
    <a href={`/family/${family.id}`} className="into" onClick={(e) => plain(e) && go(`/family/${family.id}`)}>
      <img src={`/land/${family.landscape}-small.svg`} alt="" width={52} height={52} />
      <span>
        <b>{family.surname} family</b>
        <small>{note}</small>
      </span>
    </a>
  );
}

function EditPerson({ person, graph, can, close, setMode }: Parts & { person: Person }) {
  const name = nameOf(person);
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
        <Choices legend="Life" name="life" value={person.lifeStatus} options={[...living, { value: "unknown", label: "Not known" }]} />
        <DateFields legend="Born" name="birth" value={person.birth} />
        <PlaceField name="birth-place" label="Where they were born" value={person.birthPlace} places={graph.places} />
        <DateFields legend="Died" name="death" value={person.death} />
        <PlaceField name="death-place" label="Where they died" value={person.deathPlace} places={graph.places} />
        <label>
          Gender
          <select name="gender" defaultValue={person.gender ?? ""}>
            <option value="">Not recorded</option>
            <option value="male">Man</option>
            <option value="female">Woman</option>
            <option value="other">Other</option>
          </select>
        </label>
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

function MarriagePanel({ marriage: m, mode, graph, familyId, can, hrefOf, land, setMode }: Parts & { marriage: Marriage; mode: Mode }) {
  const pair = [m.a, m.b].map((id) => graph.person(id)!).sort((a, b) => Number(a.gender === "female") - Number(b.gender === "female"));
  const names = pair.map(nameOf).join(" and ");
  if (mode === "edit")
    return (
      <>
        <h2 tabIndex={-1}>{names}</h2>
        <ActionForm action={updateMarriage.bind(null, m.id)} button="Save" done={() => setMode("read")}>
          <DateFields legend="Married" name="date" value={m.date} />
          <PlaceField name="place" label="Where" value={m.place} places={graph.places} />
          <Choices
            legend="They are"
            name="status"
            value={m.status}
            options={[{ value: "current", label: "Married" }, { value: "divorced", label: "Divorced" }, { value: "unknown", label: "Not known" }]}
          />
          <small>Keep “Married” if one of them has died.</small>
        </ActionForm>
        <Back setMode={setMode} />
        <footer>
          <ActionForm action={deleteMarriage.bind(null, m.id)} button="Delete marriage" ask="Delete this marriage? Both people stay on the site." done={() => go(`/family/${familyId}?person=${m.a}`)} quiet />
        </footer>
      </>
    );
  const children = graph.children(m.a).filter((c) => graph.parents(c.id).some((p) => p.id === m.b));
  const homes = pair.flatMap((p) => (p.homeFamilyId !== familyId ? (graph.family(p.homeFamilyId) ?? []) : []));
  return (
    <>
      <header className="two">
        <Scene land={land} />
        <div className="pair">
          <Frame person={pair[0]} />
          <Rings apart={m.status === "divorced"} />
          <Frame person={pair[1]} />
        </div>
        <h2 tabIndex={-1}>{names}</h2>
      </header>
      <p>
        {m.date || m.place ? `Married ${whenWhere(m.date, m.place)}.` : "Marriage date not known."}
        {m.status === "divorced" && " Divorced."}
        {m.status === "unknown" && " Not known if still married."}
      </p>
      <dl className="kin">
        <dt>Couple</dt>
        <dd>{pair.map((p) => <Chip key={p.id} person={p} note={lifespan(p)} hrefOf={hrefOf} />)}</dd>
        {children.length > 0 && <dt>Children</dt>}
        {children.length > 0 && <dd>{children.map((p) => <Chip key={p.id} person={p} note={lifespan(p)} hrefOf={hrefOf} />)}</dd>}
      </dl>
      {homes.map((f) => <Into key={f.id} family={f} note="Joined by this marriage" />)}
      <Gallery title="Photos" photos={graph.photosOf(m.a, m.b)} />
      <Stories {...{ graph, can, hrefOf }} stories={graph.storiesOf(m.a, m.b)} edit={(id) => setMode(`story:${id}`)} />
      {can.edit.includes(m.id) && (
        <footer>
          <button className="button" onClick={() => setMode("edit")}>Edit marriage</button>
          <button className="link" onClick={() => setMode("photo")}>Add a photo</button>
          <button className="link" onClick={() => setMode("story")}>Add a story</button>
        </footer>
      )}
    </>
  );
}

function FamilyPanel({ family, mode, graph, can, hrefOf, land, setMode }: Parts & { family: Family; mode: Mode }) {
  const born = graph.people.filter((p) => p.homeFamilyId === family.id);
  if (mode === "edit")
    return (
      <>
        <h2 tabIndex={-1}>Edit family</h2>
        <ActionForm action={updateFamily.bind(null, family.id)} button="Save" done={() => setMode("read")}>
          <FamilyFields family={family} />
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
    return theirs && pair.some((p) => p.homeFamilyId === family.id) ? [{ id: m.id, theirs, note: pair.map(nameOf).join(" and ") }] : [];
  });
  return (
    <>
      <header>
        <Scene land={land} />
        <div>
          <h2 tabIndex={-1}>The {family.surname} family</h2>
          {family.origin && <p>{family.origin}</p>}
        </div>
      </header>
      <p>{born.length === 1 ? "1 person so far was" : `${born.length} people so far were`} born into this family.</p>
      <LookedAfter family={family} can={can} />
      {joined.length > 0 && <h3>Joined by marriage</h3>}
      {joined.map((j) => <Into key={j.id} family={j.theirs} note={j.note} />)}
      <FamilyHistory familyId={family.id} graph={graph} edit={mayEdit ? (id) => setMode(`event:${id}`) : undefined} />
      <Stories {...{ graph, can, hrefOf }} stories={graph.familyStories(family.id)} edit={(id) => setMode(`story:${id}`)} />
      {mayEdit && (
        <footer>
          <button className="button" onClick={() => setMode("edit")}>Edit family</button>
          <button className="link" onClick={() => setMode("owners")}>Manage owners</button>
          <button className="link" onClick={() => setMode("photo")}>Add a photo</button>
          <button className="link" onClick={() => setMode("event")}>Add an event</button>
          <button className="link" onClick={() => setMode("story")}>Add a story</button>
        </footer>
      )}
    </>
  );
}

// Shown on the empty land of a new family
export function FirstPerson({ family, allowed }: { family: Family; allowed: boolean }) {
  return (
    <div className="sheet begin">
      <h2>{allowed ? "Add the first person" : "Nobody has been added yet"}</h2>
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
