import { useMemo, useSyncExternalStore } from "react";

// By the clock of whoever is looking, so only known in the browser. Looked at again every minute.
const minute = (changed: () => void) => {
  const timer = setInterval(changed, 60_000);
  return () => clearInterval(timer);
};
const localDay = () => {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
};
export const useToday = () => useSyncExternalStore(minute, localDay, () => "");

// The light over the sea and the land
const light = () => {
  const hour = new Date().getHours();
  return hour < 5 || hour >= 20 ? "night" : hour < 9 ? "morning" : hour < 17 ? "day" : "evening";
};
export const useLight = () => useSyncExternalStore(minute, light, () => "day");

// What is remembered on this device tells everything that shows it
const watchers = new Set<() => void>();
const watch = (changed: () => void) => {
  watchers.add(changed);
  return () => void watchers.delete(changed);
};

// Whether this device has seen that people can be pressed
const TIP = "knows-people";
let seen = false;
const knows = () => {
  try {
    return seen || !!localStorage.getItem(TIP);
  } catch {
    return seen;
  }
};
export const useTapped = () => useSyncExternalStore(watch, knows, () => true);
export function tapped() {
  if (knows()) return;
  seen = true;
  try {
    localStorage.setItem(TIP, "1");
  } catch {}
  watchers.forEach((changed) => changed());
}

// Whether the bar at the bottom of a phone is put away on this device
const FOLD = "bar-hidden";
let away = false;
const isAway = () => {
  try {
    return !!localStorage.getItem(FOLD);
  } catch {
    return away;
  }
};
export const useAway = () => useSyncExternalStore(watch, isAway, () => false);
export function putAway(hide: boolean) {
  away = hide;
  try {
    if (hide) localStorage.setItem(FOLD, "1");
    else localStorage.removeItem(FOLD);
  } catch {}
  watchers.forEach((changed) => changed());
}

// Birthdays crossed away on this device: who, and on which day. They come back next year.
const KEY = "hidden-birthdays";
let unsaved = "{}"; // if the browser keeps nothing, at least until the page is closed
const kept = () => {
  try {
    return localStorage.getItem(KEY) ?? unsaved;
  } catch {
    return unsaved;
  }
};
// A birthday shows for two weeks, so a cross older than that is of no use
const still = (text: string, today: string): [string, string][] => {
  try {
    return Object.entries<string>(JSON.parse(text)).filter(([, day]) => Date.parse(today) - Date.parse(day) < 15 * 86400000);
  } catch {
    return [];
  }
};
export function useHidden(today: string) {
  const text = useSyncExternalStore(watch, kept, () => "{}");
  return useMemo(() => new Set(still(text, today).map(([id]) => id)), [text, today]);
}
export function hideBirthday(id: string, today: string) {
  unsaved = JSON.stringify({ ...Object.fromEntries(still(kept(), today)), [id]: today });
  try {
    localStorage.setItem(KEY, unsaved);
  } catch {}
  watchers.forEach((changed) => changed());
}
