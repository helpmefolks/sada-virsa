import Link from "next/link";
import { Sheet } from "@/components/sheet";
import { requireRights } from "@/lib/access";
import { signOut } from "./actions";

export default async function Home() {
  const { admin, world } = await requireRights();
  const count = (id: string) => world.people.filter((p) => p.homeFamilyId === id).length;
  return (
    <Sheet wide>
      <h1>Families</h1>
      {!world.families.length && <p>{admin ? "Add your first family to begin." : "No families have been added yet."}</p>}
      <ul className="families">
        {world.families.map((f) => (
          <li key={f.id}>
            <Link href={`/family/${f.id}`}>
              <img src={`/land/${f.landscape}-small.svg`} alt="" width={56} height={56} />
              <span>
                <b>{f.surname}</b>
                <small>{count(f.id) === 1 ? "1 person" : `${count(f.id)} people`}</small>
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
