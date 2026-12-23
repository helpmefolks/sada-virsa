import Link from "next/link";
import { Sheet } from "@/components/sheet";
import { requireUser } from "@/lib/access";
import { getFamilies } from "@/lib/people";
import { signOut } from "./actions";

export default async function Home() {
  const user = await requireUser();
  const families = await getFamilies();
  const admin = user.role === "admin";
  return (
    <Sheet wide>
      <h1>Families</h1>
      {!families.length && <p>{admin ? "Add your first family to begin." : "No families have been added yet."}</p>}
      <ul className="families">
        {families.map((f) => (
          <li key={f.id}>
            <Link href={`/family/${f.id}`}>
              <img src={`/land/${f.landscape}-small.svg`} alt="" width={56} height={56} />
              <span>
                <b>{f.surname}</b>
                <small>{f.people === 1 ? "1 person" : `${f.people} people`}</small>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {admin && <Link href="/family/new" className="button">Add a family</Link>}
      <nav className="links foot">
        {admin && <Link href="/accounts">Accounts</Link>}
        <Link href="/password">Change password</Link>
        <form action={signOut}>
          <button className="link">Sign out</button>
        </form>
      </nav>
    </Sheet>
  );
}
