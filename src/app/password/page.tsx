import { Sheet } from "@/components/sheet";
import { requireUser } from "@/lib/access";
import { getT } from "@/lib/server-language";
import { PasswordForm } from "./form";

export default async function Password() {
  await requireUser();
  const t = await getT();
  return (
    <Sheet back>
      <h1>{t("Change password")}</h1>
      <PasswordForm />
    </Sheet>
  );
}
