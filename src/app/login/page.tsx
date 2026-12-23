import { redirect } from "next/navigation";
import { Sheet } from "@/components/sheet";
import { getUser } from "@/lib/access";
import { LoginForm } from "./form";

export default async function Login() {
  if (await getUser()) redirect("/");
  return (
    <Sheet>
      <h1>Family tree</h1>
      <LoginForm />
      <p className="quiet">Forgot your password? Ask the person who gave you this account to reset it.</p>
    </Sheet>
  );
}
