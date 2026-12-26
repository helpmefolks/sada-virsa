"use client";

import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { BackButton } from "@/components/back";
import { useT } from "@/components/language";
import { canFetch } from "@/lib/address";
import type { Key, Values } from "@/lib/language";
import { Icon, type IconName } from "./icons";
import { type Pic, Picture } from "./help-pictures";
import { go, plain } from "./shell";

type Step = [text: Key, picture?: Pic, values?: Values];
type Guide = { id: string; icon: IconName; title: Key; steps: Step[] };

const person: Step = ["Press their picture.", { tree: "son" }];
const press = (word: Key, picture: Pic): Step => ["Press “{button}”.", picture, { button: { word } }];
const deed = (word: Key, icon: IconName) => press(word, { tile: word, icon });
// A website opened from a folder cannot make one
const lab: Step = ["For a photo lab, press “{button}” and give them that file.", { button: "Save as a photo (JPG)" }, { button: { word: "Save as a photo (JPG)" } }];
const adding = deed("Add family member", "person");

const looking: Guide[] = [
  { id: "look", icon: "hand", title: "Look around the tree", steps: [
    ["Move the tree with one finger, or with the mouse.", { tree: "move" }],
    ["Make it bigger or smaller with two fingers, or with + and −.", { zoom: true }],
    ["The small round button under a couple hides their children, or shows them again.", { tree: "knot" }],
    ["On a phone, the small arrow above the bar at the bottom hides it, and brings it back."],
  ] },
  { id: "person", icon: "tree", title: "Know about a person", steps: [
    person,
    ["Their details open. Slide up to read everything.", { card: true }],
    ["For their whole life, photos and stories, press “{button}”.", { button: "More about them" }, { button: { word: "More about them" } }],
  ] },
  { id: "family", icon: "info", title: "See the details of a family", steps: [
    press("About this family", { button: "About this family", icon: "info" }),
    ["You see where they come from, their photos and their stories."],
  ] },
  { id: "find", icon: "search", title: "Find someone", steps: [
    press("Search", { dock: "Search" }),
    ["Type a few letters of the name, then press it in the list.", { field: "Search a family or a person", typed: true }],
  ] },
  { id: "kin", icon: "kin", title: "How are we related?", steps: [
    person,
    deed("How are we related?", "kin"),
    ["You see the family word, and the way between you lights up in the tree.", { pair: true }],
  ] },
  { id: "joined", icon: "families", title: "Open the family of a wife or husband", steps: [
    ["Press the small round picture above them. Their family’s tree opens.", { tree: "door" }],
    ["The arrow at the top brings you back.", { back: true }],
  ] },
  { id: "print", icon: "print", title: "Print the tree", steps: [
    press("About this family", { button: "About this family", icon: "info" }),
    deed("Print the tree", "print"),
    ["Choose the paper, then press “{button}”.", { button: "Print or save as PDF" }, { button: { word: "Print or save as PDF" } }],
    ...(canFetch ? [lab] : []),
  ] },
];
const settings: Guide = { id: "settings", icon: "words", title: "Change the language or your password", steps: [
  press("Menu", { dock: "Menu" }),
  ["Choose your language, or press “{button}”.", { languages: true }, { button: { word: "Change password" } }],
] };
// In a website saved to a folder there is no password
const language: Guide = { id: "language", icon: "words", title: "Change the language", steps: [
  press("Menu", { dock: "Menu" }),
  ["Choose your language.", { languages: true }],
] };

// The admin's download has everything, and is called so
const keep = (button: Key): Guide => ({ id: "download", icon: "download", title: "Keep a copy of the families and photos", steps: [
  press("Menu", { dock: "Menu" }),
  press(button, { button }),
  ["A ZIP file is saved on your phone or computer. Open it to find the photos, and lists for Excel."],
  ["Share it only with family."],
] });

const website: Guide = { id: "website", icon: "families", title: "Keep the tree as a website", steps: [
  press("Menu", { dock: "Menu" }),
  press("Save as website", { button: "Save as website" }),
  ["A ZIP file is saved. On a computer, unpack it, then open “index.html” from the folder. It works without the internet."],
  ["It has no password, so share it only with family."],
] };

const owners: Guide[] = [
  { id: "child", icon: "person", title: "Add a son or daughter", steps: [
    ["Press the picture of the father or mother.", { tree: "father" }],
    adding,
    ["Choose who they are.", { kinds: ["Son", "Daughter"] }],
    ["Write the name, then press “{button}”.", { field: "Name", button: "Add to the tree" }, { button: { word: "Add to the tree" } }],
  ] },
  { id: "parents", icon: "tree", title: "Add parents, a brother or a sister", steps: [
    person,
    adding,
    ["Choose who they are.", { kinds: ["Father", "Mother", "Brother", "Sister"] }],
    ["To add a brother or sister, add a parent first."],
  ] },
  { id: "marriage", icon: "kin", title: "Add a marriage", steps: [
    ["Press their picture.", { tree: "alone" }],
    adding,
    ["Choose Wife or Husband. This adds the marriage too.", { kinds: ["Wife"] }],
    ["Write the name. If you know the family they were born into, choose it, and the two trees join.", { field: "Family they were born into", typed: true }],
    ["To add the date of the wedding, press the rings between them, then “{button}”.", { tree: "rings" }, { button: { word: "Edit marriage" } }],
  ] },
  { id: "photo", icon: "photo", title: "Add a photo", steps: [
    person,
    deed("Add photo", "photo"),
    ["Choose the photo, say who is in it, and save it.", { button: "Save" }],
    ["To change the picture in the tree, press it at the top of their details.", { card: true }],
  ] },
  { id: "story", icon: "story", title: "Tell a story", steps: [
    person,
    deed("Tell a story", "story"),
    ["Write it as you would tell it, then save it.", { button: "Save" }],
  ] },
  { id: "correct", icon: "edit", title: "Correct a mistake", steps: [
    person,
    deed("Edit details", "edit"),
    ["Change what is wrong, then press “{button}”.", { button: "Save" }, { button: { word: "Save" } }],
  ] },
  { id: "linked", icon: "home", title: "Start the family of a wife or husband", steps: [
    ["Press the picture of the wife or husband.", { tree: "wife" }],
    deed("Edit details", "edit"),
    ["At “{field}”, choose “{choice}”.", { field: "Family they were born into", typed: "A family not listed here" }, { field: { word: "Family they were born into" }, choice: { word: "A family not listed here" } }],
    ["Write the name of that family and save. A new tree begins, joined to this one.", { button: "Save" }],
  ] },
  { id: "owner", icon: "owners", title: "Let someone else edit", steps: [
    press("About this family", { button: "About this family", icon: "info" }),
    deed("Who can edit", "owners"),
    ["Type their name, choose it, and press “{button}”. They need an account first.", { button: "Add owner" }, { button: { word: "Add owner" } }],
  ] },
];

const admins: Guide[] = [
  { id: "create", icon: "home", title: "Start a new family", steps: [
    press("Menu", { dock: "Menu" }),
    press("Add a family", { button: "Add a family" }),
    ["Write the surname, choose a landscape, and press “{button}”.", { field: "Family name", button: "Add family" }, { button: { word: "Add family" } }],
    ["Then add the first person. Everyone else is added from them.", { button: "Add person" }],
  ] },
  { id: "account", icon: "owners", title: "Give someone an account", steps: [
    press("Menu", { dock: "Menu" }),
    press("Accounts", { button: "Accounts" }),
    ["Write their name, their email and a password of at least 8 characters.", { field: "Password" }],
    ["Choose who they are in the tree, and press “{button}”.", { field: "This person in the tree", button: "Create account" }, { button: { word: "Create account" } }],
    ["Tell them their email and password yourself. The site sends nothing."],
  ] },
  { id: "changes", icon: "event", title: "See what was added or changed", steps: [
    press("Menu", { dock: "Menu" }),
    press("What changed", { button: "What changed" }),
    ["Search a name, or choose a family, who did it, or a time.", { field: "Search", typed: true }],
    ["“{button}” shows who signed in, and what changed about accounts and who can edit.", { button: "Accounts and sign-ins" }, { button: { word: "Accounts and sign-ins" } }],
  ] },
  { id: "reset", icon: "key", title: "When someone forgets their password", steps: [
    press("Menu", { dock: "Menu" }),
    press("Accounts", { button: "Accounts" }),
    ["Beside their name, press “{button}”.", { button: "Reset password" }, { button: { word: "Reset password" } }],
    ["Type a new password, save it, and tell it to them."],
  ] },
];

// How to use the site: a list of short guides, and one guide at a time. Only the guides for what this person can do.
export function Help({ owner, admin, saved, leave }: { owner: boolean; admin: boolean; saved?: boolean; leave: () => void }) {
  const t = useT();
  const id = useSearchParams().get("guide");
  const groups: [Key, Guide[]][] = [["For everyone", saved ? [...looking, language] : [...looking, settings, keep(admin ? "Download all data" : "Download my families"), website]]];
  if (owner || admin) groups.push(["Adding and changing", owners]);
  if (admin) groups.push(["Only for you", admins]);
  const all = groups.flatMap(([, list]) => list);
  const at = all.findIndex((g) => g.id === id);
  const guide = all[at];
  const next = guide && all[at + 1];
  useEffect(() => {
    scrollTo(0, 0);
    if (guide) document.querySelector<HTMLElement>(".help h1")?.focus({ preventScroll: true });
  }, [guide]);
  const link = (g: Guide) => ({ href: `/help?guide=${g.id}`, onClick: (e: React.MouseEvent) => plain(e) && go(`/help?guide=${g.id}`) });
  return (
    <div className="help">
      <BackButton back={() => (guide ? go("/help") : leave())} />
      <main>
        {guide ? (
          <>
            <h1 tabIndex={-1}>{t(guide.title)}</h1>
            <ol className="steps">
              {guide.steps.map(([text, picture, values], i) => (
                <li key={i}>
                  <p>{t(text, values)}</p>
                  {picture && <Picture {...picture} />}
                </li>
              ))}
            </ol>
            <p className="onwards">
              <a href="/help" className="button light" onClick={(e) => plain(e) && go("/help")}>{t("All guides")}</a>
              {next && <a className="button" {...link(next)}>{t("Next: {title}", { title: { word: next.title } })}</a>}
            </p>
          </>
        ) : (
          <>
            <h1>{t("How to use")}</h1>
            <p>{t("Press what you want to do.")}</p>
            {groups.map(([title, list]) => (
              <section key={title}>
                {groups.length > 1 && <h2>{t(title)}</h2>}
                <ul>
                  {list.map((g) => (
                    <li key={g.id}><a {...link(g)}><Icon name={g.icon} />{t(g.title)}</a></li>
                  ))}
                </ul>
              </section>
            ))}
          </>
        )}
      </main>
    </div>
  );
}
