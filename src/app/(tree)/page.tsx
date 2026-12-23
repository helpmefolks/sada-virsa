import { requireUser } from "@/lib/access";

// Drawn by the layout, which stays in place while moving between families
export default async function Home() {
  await requireUser();
  return null;
}
