import type { Item } from "@/lib/find";
import type { T } from "@/lib/language";

// Everyone with an account, and those in the log whose account is gone
export function people(accounts: { id: string; name: string }[], logged: [id: string | null, name: string | null][], t: T): Item[] {
  const all = new Map<string, Item>();
  for (const [id, name] of logged) if (id && name) all.set(id, { id, label: name, note: t("Account deleted") });
  for (const { id, name } of accounts) all.set(id, { id, label: name });
  return [...all.values()].sort((a, b) => a.label.localeCompare(b.label));
}
