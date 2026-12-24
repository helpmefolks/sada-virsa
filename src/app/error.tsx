"use client";

import { useT } from "@/components/language";
import { Sheet } from "@/components/sheet";

export default function Broken() {
  const t = useT();
  return (
    <Sheet>
      <h1>{t("Something went wrong")}</h1>
      <p>{t("Everything already saved is safe. Try again in a moment.")}</p>
      <button className="button" onClick={() => location.reload()}>{t("Try again")}</button>
    </Sheet>
  );
}
