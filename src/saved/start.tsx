// Opens the tree in a website saved to a folder, for someone who can only look. data.js has the families, written by site.ts.
import { createRoot } from "react-dom/client";
import "@/app/globals.css";
import { Shell } from "@/app/(tree)/shell";
import "@/app/(tree)/dock.css";
import "@/app/(tree)/sea.css";
import "@/app/(tree)/tree.css";
import "@/app/(tree)/help.css";
import { Language } from "@/components/language";
import { Notices } from "@/components/notices";
import { asLang } from "@/lib/language";
import type { SavedSite } from "./site";
import { at, LANGUAGE } from "./stand-ins";

const { world, you, saved, lang } = (window as unknown as { savedSite: SavedSite }).savedSite;
let chosen: string | null = null;
try {
  chosen = localStorage.getItem(LANGUAGE);
} catch {}
const start = asLang(chosen ?? lang);
document.documentElement.lang = start;

// Links stand on the page as on the site, so one opened in a new tab needs its # first
function elsewhere(e: MouseEvent) {
  const href = (e.target as Element).closest?.("a")?.getAttribute("href");
  if (e.defaultPrevented || e.button === 2 || !href || !/^[/?]/.test(href)) return;
  e.preventDefault();
  open(`${location.pathname}#${href.startsWith("?") ? at().path : ""}${href}`);
}
document.addEventListener("click", elsewhere);
document.addEventListener("auxclick", elsewhere);

const nobody = { families: [], edit: [], addTo: [], owners: {}, care: { admin: false, owners: {}, accounts: [] } };
createRoot(document.getElementById("tree")!).render(
  <Language start={start}>
    <Notices>
      <Shell world={world} you={you} saved={saved} admin={false} can={nobody} />
    </Notices>
  </Language>,
);
