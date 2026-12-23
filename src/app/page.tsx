import Link from "next/link";
import { requireUser } from "@/lib/access";
import { signOut } from "./actions";

export default async function Home() {
  const user = await requireUser();
  return (
    <main className="sheet">
      <h1>Hello, {user.name}</h1>
      <p>The family tree will grow here.</p>
      <nav className="links">
        {user.role === "admin" && <Link href="/accounts">Accounts</Link>}
        <Link href="/password">Change password</Link>
        <form action={signOut}>
          <button className="link">Sign out</button>
        </form>
      </nav>
    </main>
  );
}
