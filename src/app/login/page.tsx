import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { Maker } from "@/components/maker";
import { Sheet } from "@/components/sheet";
import { getUser } from "@/lib/access";
import { getT } from "@/lib/server-language";
import { LoginForm } from "./form";

export default async function Login() {
  if (await getUser()) redirect("/");
  const t = await getT();
  return (
    <Sheet>
      <h1><Logo /></h1>
      <LoginForm />
      <p className="quiet">{t("Forgot your password? Ask the person who gave you this account to reset it.")}</p>
      <Maker t={t} />
    </Sheet>
  );
}
