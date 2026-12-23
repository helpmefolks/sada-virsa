import { redirect } from "next/navigation";
import { Sheet } from "@/components/sheet";
import { getUser } from "@/lib/access";
import { getT } from "@/lib/server-language";
import { LoginForm } from "./form";

export default async function Login() {
  if (await getUser()) redirect("/");
  const t = await getT();
  return (
    <Sheet>
      <h1>{t("Family tree")}</h1>
      <LoginForm />
      <p className="quiet">{t("Forgot your password? Ask the person who gave you this account to reset it.")}</p>
    </Sheet>
  );
}
