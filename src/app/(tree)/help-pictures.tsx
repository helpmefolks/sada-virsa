import { useT } from "@/components/language";
import type { Key } from "@/lib/language";
import type { Person } from "@/lib/world";
import { Bloom, Frame, FrameDefs, Rings } from "./frame";
import { Icon, type IconName } from "./icons";
import { Tiles } from "./tiles";

// What a step shows. Made of the site's own buttons and portraits, so it looks the same and speaks the same language.
export type Pic = {
  tree?: "son" | "alone" | "father" | "wife" | "rings" | "knot" | "door" | "move"; // a small family, and what to press in it
  tile?: Key;
  button?: Key;
  icon?: IconName;
  dock?: "Search" | "Menu";
  field?: Key;
  typed?: true | Key;
  kinds?: Key[];
  card?: true;
  pair?: true;
  zoom?: true;
  back?: true;
  languages?: true;
};

// A family that does not exist
const names = {
  en: ["Mohan", "Kamla", "Rohan", "Meena"],
  pa: ["ਮੋਹਨ", "ਕਮਲਾ", "ਰੋਹਨ", "ਮੀਨਾ"],
  hi: ["मोहन", "कमला", "रोहन", "मीना"],
};
const made = (id: string, gender: "male" | "female", avatar: number): Person => ({ id, homeFamilyId: null, birthName: "", currentName: null, nickname: null, gender, lifeStatus: "living", birthOrder: null, avatar, bio: null, birth: null, birthPlace: null, death: null, deathPlace: null, livesIn: null, photo: null, photoId: null, youngId: null });
const father = made("help-1", "male", 1);
const mother = made("help-2", "female", 1);
const son = made("help-3", "male", 0);
const wife = made("help-4", "female", 2);

// The finger that shows where to press
const Hand = () => <span className="finger"><Icon name="hand" /></span>;

export function Picture({ tree, tile, button, icon, dock, field, typed, kinds, card, pair, zoom, back, languages }: Pic) {
  const t = useT();
  const [dad, mum, boy, girl] = names[t.lang];
  const one = (person: Person, name: string, here = false) => (
    <span className="one">
      <Frame person={person} />
      <b>{name}</b>
      {here && <Hand />}
    </span>
  );
  return (
    <div className={tree || pair ? "picture scenery" : "picture"} inert aria-hidden="true">
      <FrameDefs />
      {tree && (
        <div className="little-tree">
          <div>
            {one(father, dad, tree === "father")}
            <span className="ring"><Bloom plain={false} /><Rings /></span>
            {one(mother, mum)}
          </div>
          <span className="stem">{tree === "knot" && <><i>⌃</i><Hand /></>}</span>
          {tree === "alone" ? <div>{one(son, boy, true)}</div> : <div className="younger">
            {one(son, boy, tree === "son")}
            <span className="ring"><Bloom plain={false} /><Rings />{tree === "rings" && <Hand />}</span>
            <span className="one">
              {tree === "door" && <span className="door"><img src="/land/river-small.svg" alt="" /><Hand /></span>}
              <Frame person={wife} />
              <b>{girl}</b>
              {tree === "wife" && <Hand />}
            </span>
          </div>}
          {tree === "move" && <span className="slide">←<Icon name="hand" />→</span>}
        </div>
      )}
      {card && <div className="card">{one(son, boy, !!card)}<span><b>{boy}</b><i /><i /></span></div>}
      {pair && <div className="card">{one(father, dad)}<b>→ {t("Son")} →</b>{one(son, boy)}</div>}
      {zoom && <div className="signs"><span className="pill">+</span><span className="pill">−</span></div>}
      {back && <div className="signs"><span className="pill back"><svg viewBox="0 0 24 24"><path d="M20 12H5M11 5.5L4.5 12L11 18.5" /></svg></span></div>}
      {languages && <div className="signs languages"><button aria-pressed={t.lang === "en"}>English</button><button aria-pressed={t.lang === "pa"}>ਪੰਜਾਬੀ</button><button aria-pressed={t.lang === "hi"}>हिन्दी</button></div>}
      {kinds && <div className="kinds">{kinds.map((k) => <button key={k}>{t(k)}</button>)}</div>}
      {field && (
        <div className="box">
          <b>{t(field)}</b>
          <span>{typed === true ? girl.slice(0, 3) : typed ? t(typed) : field === "Name" ? girl : "\u00a0"}</span>
        </div>
      )}
      {tile && <div className="press"><Tiles tiles={[{ icon: icon!, label: t(tile), act: () => {} }]} /><Hand /></div>}
      {button && <div className="press"><span className="button">{icon && <Icon name={icon} />}{t(button)}</span><Hand /></div>}
      {dock && (
        <div className="dock">
          {(["Families", "Search", "Help", "Menu"] as const).map((k) => (
            <span key={k} className={k === dock ? "on" : undefined}>
              <Icon name={k.toLowerCase() as IconName} />
              {t(k)}
              {k === dock && <Hand />}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
