// The site in English, Punjabi and Hindi. The English text is the key, and words.ts has the other two.
// Names, places and stories are shown as people typed them. Safe to use in the browser.
import { words } from "./words";

export const languages = {
  en: { name: "English", short: "EN" },
  pa: { name: "ਪੰਜਾਬੀ", short: "ਪੰ" },
  hi: { name: "हिन्दी", short: "हि" },
} as const;
export type Lang = keyof typeof languages;
export type Key = keyof typeof words;
export type Values = Record<string, string | number | readonly string[] | { word: Key }>;
export type T = { (key: Key, values?: Values): string; lang: Lang };

export const asLang = (value: string | undefined): Lang => (value && Object.hasOwn(languages, value) ? (value as Lang) : "en");

function make(lang: Lang): T {
  const t = (key: Key, values: Values = {}): string => {
    // Anything after | only tells apart two meanings of the same English word
    const text = lang === "en" ? key.replace(/\|.*$/, "") : words[key][lang === "pa" ? 0 : 1];
    return text.replace(/\{(\w+)\}/g, (_, name) => {
      const value = values[name];
      return Array.isArray(value) ? listOf(value, t) : typeof value === "object" ? t((value as { word: Key }).word) : String(value ?? "");
    });
  };
  return Object.assign(t, { lang });
}
const all = { en: make("en"), pa: make("pa"), hi: make("hi") };
export const translator = (lang: Lang) => all[lang];

// "Dev, Asha and Vikram"
export function listOf(names: readonly string[], t: (key: Key) => string) {
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} ${t("and")} ${names.at(-1)}`;
}
