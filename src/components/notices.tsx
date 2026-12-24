"use client";

import { createContext, use, useCallback, useEffect, useRef, useState } from "react";
import type { T } from "@/lib/language";
import { useT } from "./language";
import "./notices.css";

const Say = createContext<(text: string) => void>(() => {});
// Shows a short note that something was done
export const useSay = () => use(Say);

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

// What to do about a field that isn't right yet
function advice(field: Field, t: T) {
  const { valueMissing, typeMismatch, tooShort } = field.validity;
  if (valueMissing) return t(field.type === "radio" ? "Choose one." : field.type === "file" ? "Choose a photo first." : "Fill this in.");
  if (typeMismatch) return t("This doesn’t look like an email.");
  if (tooShort) return t("Use at least 8 characters.");
  return field.validationMessage;
}

// The notes, and the advice beside a field, for the whole site. Both are popovers, so they show above open windows too.
export function Notices({ children }: { children: React.ReactNode }) {
  const t = useT();
  const [note, setNote] = useState<{ text: string } | null>(null);
  const [wrong, setWrong] = useState<{ field: Field; text: string } | null>(null);
  const noteBox = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const say = useCallback((text: string) => setNote({ text }), []);

  useEffect(() => {
    if (!note) return;
    const box = noteBox.current!;
    box.showPopover();
    const timer = setTimeout(() => setNote(null), 3500);
    return () => {
      clearTimeout(timer);
      box.hidePopover();
    };
  }, [note]);

  useEffect(() => {
    let first = true;
    const invalid = (e: Event) => {
      e.preventDefault(); // instead of the browser's own message
      if (!first) return;
      first = false;
      setTimeout(() => (first = true));
      const field = e.target as Field;
      field.scrollIntoView({ block: "center" });
      field.focus({ preventScroll: true });
      setWrong({ field, text: advice(field, t) });
    };
    document.addEventListener("invalid", invalid, true);
    return () => document.removeEventListener("invalid", invalid, true);
  }, [t]);

  useEffect(() => {
    if (!wrong) return;
    const box = tip.current!;
    const { left, bottom } = wrong.field.getBoundingClientRect();
    box.showPopover();
    box.style.left = `${Math.max(8, Math.min(left, innerWidth - box.offsetWidth - 8))}px`;
    box.style.top = `${bottom + 9}px`;
    const away = () => setWrong(null);
    const events = ["input", "change", "pointerdown", "wheel", "touchmove", "keydown", "resize"];
    events.forEach((e) => addEventListener(e, away, true));
    return () => {
      events.forEach((e) => removeEventListener(e, away, true));
      box.hidePopover();
    };
  }, [wrong]);

  return (
    <Say value={say}>
      {children}
      <div ref={noteBox} popover="manual" className="note" role="status">
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.5l4 4 8-9" /></svg>
        {note?.text}
      </div>
      <div ref={tip} popover="manual" className="tip" role="alert">{wrong?.text}</div>
    </Say>
  );
}

type Question = { text: string; yes: string; careful: boolean };

// Asks before doing something. Put the window anywhere in the page: it takes the colours of the family around it.
export function useAsk() {
  const t = useT();
  const box = useRef<HTMLDialogElement>(null);
  const answer = useRef<(yes: boolean) => void>(null);
  const [question, setQuestion] = useState<Question | null>(null);
  useEffect(() => {
    if (!question) return;
    box.current!.returnValue = "";
    box.current!.showModal();
  }, [question]);
  const ask = (text: string, yes: string, careful = true) =>
    new Promise<boolean>((resolve) => {
      answer.current = resolve;
      setQuestion({ text, yes, careful });
    });
  // The question itself, then what will happen
  const [, title, rest] = question?.text.match(/^(.*?\?)\s*(.*)$/s) ?? ["", question?.text, ""];
  const window = (
    <dialog
      ref={box}
      className="ask"
      aria-label={title}
      onKeyDown={(e) => e.stopPropagation()} // Escape closes only this, not the panel behind it
      onClick={(e) => e.target === box.current && box.current.close()}
      onClose={() => {
        answer.current?.(box.current!.returnValue === "yes");
        setQuestion(null);
      }}
    >
      {question && (
        <div>
          <h2>{title}</h2>
          {rest && <p>{rest}</p>}
          <footer>
            <button type="button" className="button light" onClick={() => box.current!.close()}>{t("Cancel")}</button>
            <button type="button" className={question.careful ? "button careful" : "button"} onClick={() => box.current!.close("yes")}>{question.yes}</button>
          </footer>
        </div>
      )}
    </dialog>
  );
  return [window, ask] as const;
}
