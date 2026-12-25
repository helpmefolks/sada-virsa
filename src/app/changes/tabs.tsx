import Link from "next/link";
import { getT } from "@/lib/server-language";

// The two logs stand side by side
export async function Tabs({ on }: { on: "changes" | "accounts" }) {
  const t = await getT();
  return (
    <nav className="logs">
      <Link href="/changes" replace aria-current={on === "changes" ? "page" : undefined}>{t("The families")}</Link>
      <Link href="/changes/accounts" replace aria-current={on === "accounts" ? "page" : undefined}>{t("Accounts and sign-ins")}</Link>
    </nav>
  );
}
