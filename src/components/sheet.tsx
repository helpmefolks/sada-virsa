import type { CSSProperties } from "react";
import { BackLink } from "./back";
import { LanguageSwitch } from "./language";
import { type Landscape, landscapes } from "@/lib/landscapes";

// A page of paper standing in a family's landscape
export function Sheet({ landscape = "domes", wide, back, children }: { landscape?: Landscape; wide?: boolean; back?: boolean; children: React.ReactNode }) {
  const style = { "--deep": landscapes[landscape].deep, "--land": `url(/land/${landscape}.svg)` } as CSSProperties;
  return (
    <div className="place" style={style}>
      {back && <BackLink />}
      <LanguageSwitch />
      <main className={wide ? "sheet wide" : "sheet"}>{children}</main>
    </div>
  );
}
