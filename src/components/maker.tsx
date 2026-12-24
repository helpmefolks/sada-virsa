import type { T } from "@/lib/language";

// Who built the site, in small
export const Maker = ({ t }: { t: T }) => (
  <p className="maker">
    {t("Made by")} <img src="/helpmefolks.svg" alt="" width={13} height={16} /> <span translate="no">helpmefolks</span>
  </p>
);
