import { asc } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/db";
import { user } from "@/db/schema";
import { Sheet } from "@/components/sheet";
import { requireAdmin } from "@/lib/access";
import { AccountRow, NewAccount } from "./forms";

export default async function Accounts() {
  const me = await requireAdmin();
  const accounts = await db
    .select({ id: user.id, name: user.name, email: user.email, off: user.banned })
    .from(user)
    .orderBy(asc(user.name));
  return (
    <Sheet wide>
      <h1>Accounts</h1>
      <p>Everyone here can see all the families.</p>
      <NewAccount />
      <ul className="accounts">
        {accounts.map((a) => (
          <AccountRow key={a.id} account={a} mine={a.id === me.id} />
        ))}
      </ul>
      <Link href="/">Back</Link>
    </Sheet>
  );
}
