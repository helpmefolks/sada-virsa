import { notFound } from "next/navigation";
import { requireRights } from "@/lib/access";

// Drawn by the layout, which stays in place while moving between families
export default async function FamilyPage({ params }: { params: Promise<{ id: string }> }) {
  const { graph } = await requireRights();
  if (!graph.family((await params).id)) notFound();
  return null;
}
