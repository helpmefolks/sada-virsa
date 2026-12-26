// A website saved to a folder has no server. pack.ts puts these in place of next/navigation, next/link and lib/address.
// What is open stands after the # in the address, the only part a browser lets a page opened from a folder change.
import { useMemo, useSyncExternalStore } from "react";

// A page opened from a folder may not read the files beside it, only show them
export const canFetch = location.protocol !== "file:";

const now = () => location.hash.slice(1) || "/";
export function at() {
  const [path, ...rest] = now().split("?");
  return { path, query: rest.length ? `?${rest.join("?")}` : "" };
}

const watchers = new Set<() => void>();
const tell = () => watchers.forEach((changed) => changed());
addEventListener("popstate", tell); // back, forward, and an address typed by hand
export function show(href: string) {
  history.pushState(null, "", `#${href}`);
  tell();
}
export function swap(href: string) {
  history.replaceState(null, "", `#${href}`);
  tell();
}
const useNow = () => useSyncExternalStore((changed) => (watchers.add(changed), () => void watchers.delete(changed)), now);

export function usePathname() {
  useNow();
  return at().path;
}
export function useSearchParams() {
  useNow();
  const { query } = at();
  return useMemo(() => new URLSearchParams(query), [query]);
}

// Nothing to load again. The language is remembered here, since a page in a folder has no cookies.
export const LANGUAGE = "language";
const router = {
  refresh() {
    try {
      localStorage.setItem(LANGUAGE, document.documentElement.lang);
    } catch {}
  },
};
export const useRouter = () => router;

export default function Link({ href, ...rest }: React.ComponentProps<"a">) {
  return <a href={`#${href}`} {...rest} />;
}
