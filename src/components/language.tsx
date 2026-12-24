"use client";

import { useRouter } from "next/navigation";
import { createContext, use, useState } from "react";
import { type Lang, languages, translator } from "@/lib/language";

const Chosen = createContext<{ lang: Lang; choose: (lang: Lang) => void }>({ lang: "en", choose: () => {} });

export function Language({ start, children }: { start: Lang; children: React.ReactNode }) {
  const [lang, setLang] = useState(start);
  const router = useRouter();
  function choose(next: Lang) {
    document.cookie = `lang=${next}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = next;
    setLang(next);
    router.refresh(); // for the text that comes from the server
  }
  return <Chosen value={{ lang, choose }}>{children}</Chosen>;
}

// A part of the page in a language of its own, such as the printed tree
export const Speak = ({ lang, children }: { lang: Lang; children: React.ReactNode }) => <Chosen value={{ lang, choose: () => {} }}>{children}</Chosen>;

export const useT = () => translator(use(Chosen).lang);

export function LanguageSwitch() {
  const { lang, choose } = use(Chosen);
  return (
    <div className="languages" role="group" aria-label="Language / ਭਾਸ਼ਾ / भाषा">
      {(Object.keys(languages) as Lang[]).map((l) => (
        <button key={l} type="button" lang={l} aria-label={languages[l].name} aria-pressed={l === lang} onClick={() => choose(l)}>
          <span>{languages[l].name}</span>
          <span>{languages[l].short}</span>
        </button>
      ))}
    </div>
  );
}
