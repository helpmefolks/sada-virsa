import Link from "next/link";
import { requireUser } from "@/lib/access";
import { PasswordForm } from "./form";

export default async function Password() {
  await requireUser();
  return (
    <main className="sheet">
      <h1>Change password</h1>
      <PasswordForm />
      <Link href="/">Back</Link>
    </main>
  );
}
