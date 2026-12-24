import type { Metadata } from "next";
import { Baloo_Paaji_2, Kalam, Laila, Mukta_Mahee, Yatra_One } from "next/font/google";
import { Language } from "@/components/language";
import { Notices } from "@/components/notices";
import { getT } from "@/lib/server-language";
import "./globals.css";

const body = Laila({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-body" });
const display = Yatra_One({ subsets: ["latin"], weight: "400", variable: "--font-display" });
// The two above have no Punjabi letters. These are only downloaded when there are some on the page.
const bodyPa = Mukta_Mahee({ subsets: ["gurmukhi"], weight: ["400", "500", "600", "700"], variable: "--font-body-pa", preload: false });
const displayPa = Baloo_Paaji_2({ subsets: ["gurmukhi"], weight: "600", variable: "--font-display-pa", preload: false });
// For words written under photos
const hand = Kalam({ subsets: ["latin", "devanagari"], weight: "400", variable: "--font-hand", preload: false });

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT())("Family Tree"), robots: { index: false, follow: false } });

export default async function Layout({ children }: { children: React.ReactNode }) {
  const { lang } = await getT();
  return (
    <html lang={lang} className={[body, display, bodyPa, displayPa, hand].map((f) => f.variable).join(" ")}>
      <body>
        <Language start={lang}>
          <Notices>{children}</Notices>
        </Language>
      </body>
    </html>
  );
}
