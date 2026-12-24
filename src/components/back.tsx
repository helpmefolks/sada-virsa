"use client";

import Link from "next/link";
import { useT } from "./language";

const Arrow = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H5M11 5.500L4.500 12L11 18.500" /></svg>;

// The round arrow at the top left of everything that opens
export function BackButton({ back }: { back: () => void }) {
  const t = useT();
  return <button type="button" className="pill back" aria-label={t("Back")} onClick={back}><Arrow /></button>;
}

// The same on a page of its own
export function BackLink() {
  const t = useT();
  return <Link href="/" className="pill back" aria-label={t("Back")}><Arrow /></Link>;
}
