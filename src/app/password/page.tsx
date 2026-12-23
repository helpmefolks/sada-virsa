import Link from "next/link";
import { Sheet } from "@/components/sheet";
import { requireUser } from "@/lib/access";
import { getT } from "@/lib/server-language";
import { PasswordForm } from "./form";

export default async function Password() {
  await requireUser();
  const t = await getT();
  return (
    <Sheet>
      <h1>{t("Change password")}</h1>
      <PasswordForm />
      <Link href="/">{t("Back")}</Link>
    </Sheet>
  );
}
