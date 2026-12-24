import { Sheet } from "@/components/sheet";
import { getT } from "@/lib/server-language";

export default async function NotFound() {
  const t = await getT();
  return (
    <Sheet back>
      <h1>{t("This page isn’t here")}</h1>
      <p>{t("It may have been removed, or the link may be wrong.")}</p>
      <a className="button" href="/">{t("Go to all families")}</a>
    </Sheet>
  );
}
