import { requireUser } from "@/lib/access";

// Drawn by the layout, like the trees, so going there and back loads nothing again
export default async function HelpPage() {
  await requireUser();
  return null;
}
