import Link from "next/link";
import { Sheet } from "@/components/sheet";
import { requireUser } from "@/lib/access";
import { PasswordForm } from "./form";

export default async function Password() {
  await requireUser();
  return (
    <Sheet>
      <h1>Change password</h1>
      <PasswordForm />
      <Link href="/">Back</Link>
    </Sheet>
  );
}
