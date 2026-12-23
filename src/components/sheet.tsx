import type { CSSProperties } from "react";
import { LanguageSwitch } from "./language";
import { type Landscape, landscapes } from "@/lib/landscapes";

// A page of paper standing in a family's landscape
export function Sheet({ landscape = "domes", wide, children }: { landscape?: Landscape; wide?: boolean; children: React.ReactNode }) {
  const style = { "--deep": landscapes[landscape].deep, "--land": `url(/land/${landscape}.svg)` } as CSSProperties;
  return (
    <div className="place" style={style}>
      <LanguageSwitch />
      <main className={wide ? "sheet wide" : "sheet"}>{children}</main>
    </div>
  );
}
