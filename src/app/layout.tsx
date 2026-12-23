import type { Metadata } from "next";
import { Laila, Yatra_One } from "next/font/google";
import "./globals.css";

const body = Laila({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-body" });
const display = Yatra_One({ subsets: ["latin"], weight: "400", variable: "--font-display" });

export const metadata: Metadata = { title: "Family tree", robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable}`}>
      <body>{children}</body>
    </html>
  );
}
