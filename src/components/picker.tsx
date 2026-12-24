"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Frame } from "@/app/(tree)/frame";
import { type Item, search } from "@/lib/find";
import { useT } from "./language";
import "./picker.css";

const MOST = 40; // shown at once

type Props = {
  label: string;
  items: Item[];
  name?: string; // sends the chosen id with the form
  start?: string; // the id chosen at first
  pick?: (id: string, typed: string) => void;
  clears?: boolean; // empties after each choice, for choosing several
  required?: boolean;
  hint?: string;
  hideLabel?: boolean;
  open?: boolean; // the list always shows, for the search window
  disabled?: boolean;
  free?: boolean; // the list only suggests: anything typed is kept, and text is sent, not an id
  left?: (typed: string) => string; // the id to choose when something was typed but nothing was chosen
};

// Type part of a name and choose from the list
export function Picker({ label, items, name, start, pick, clears, required, hint, hideLabel, open: always, disabled, free, left }: Props) {
  const t = useT();
  const id = useId();
  const [chosen, setChosen] = useState(start);
  const [typed, setTyped] = useState<string | null>(null); // null until something is typed
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);

  const current = items.find((i) => i.id === chosen);
  const found = always || open ? search(items, typed ?? "") : [];
  const shown = always || (open && (!free || found.length > 0));
  const options = found.slice(0, MOST);

  useEffect(() => {
    input.current!.setCustomValidity(required && !current ? t("Choose from the list.") : "");
  }, [required, current, t]);
  useEffect(() => {
    if (always) input.current!.focus();
  }, [always]);
  useEffect(() => {
    if (open && !always) list.current?.scrollIntoView({ block: "nearest" });
  }, [open, always]);
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [at]);

  function close() {
    setOpen(false);
    setTyped(null);
    setAt(-1);
  }
  function choose(item: Item) {
    if (!clears) setChosen(free ? item.label : item.id);
    close();
    pick?.(item.id, typed ?? "");
  }
  function leave() {
    if (free && typed !== null) setChosen(typed.trim());
    if (left && typed !== null) setChosen(left(typed.trim()));
    close();
  }
  function key(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!shown) return setOpen(true);
      const step = e.key === "ArrowDown" ? 1 : -1;
      if (options.length) setAt(at < 0 ? (step > 0 ? 0 : options.length - 1) : (at + step + options.length) % options.length);
    } else if (e.key === "Enter" && shown && (options[at] || typed)) {
      e.preventDefault();
      if (options[at]) choose(options[at]);
      else if (free) leave();
    } else if (e.key === "Escape" && open && !always) {
      // Closes only the list, not the panel around it
      e.preventDefault();
      e.stopPropagation();
      if (free) leave();
      else close();
    }
  }

  return (
    <div className="field">
      {!hideLabel && <label htmlFor={id}>{label}</label>}
      <div className="picker">
        <input
          ref={input}
          id={id}
          role="combobox"
          aria-label={hideLabel ? label : undefined}
          aria-expanded={shown}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={shown && options[at] ? `${id}-${at}` : undefined}
          autoComplete="off"
          spellCheck={false}
          placeholder={hint ?? t("Type a name")}
          disabled={disabled}
          maxLength={free ? 300 : undefined}
          value={typed ?? (clears ? "" : ((free ? chosen : current?.label) ?? ""))}
          onChange={(e) => {
            setTyped(e.target.value);
            setOpen(true);
            setAt(e.target.value.trim() && !free ? 0 : -1);
          }}
          onFocus={(e) => !free && e.target.select()}
          onClick={() => setOpen(true)}
          onBlur={leave}
          onKeyDown={key}
        />
        {name && <input type="hidden" name={name} value={(free ? typed : null) ?? chosen ?? ""} />}
        {shown && (
          <ul ref={list} id={`${id}-list`} role="listbox" aria-label={label} onPointerDown={(e) => e.pointerType === "mouse" && e.preventDefault()} onMouseDown={(e) => e.preventDefault()}>
            {options.map((item, n) => (
              <li key={item.id} id={`${id}-${n}`} role="option" aria-selected={n === at} onPointerMove={() => n !== at && setAt(n)} onClick={() => choose(item)}>
                {item.person && <Frame person={item.person} />}
                {item.landscape && <img src={`/land/${item.landscape}-small.svg`} alt="" />}
                <span>
                  <b>{item.label}</b>
                  {item.note && <small>{item.note}</small>}
                </span>
              </li>
            ))}
            {!options.length && <li className="none" role="presentation">{t("Nothing by that name.")}</li>}
            {found.length > MOST && <li className="none" role="presentation">{t("Type more of the name to see the rest.")}</li>}
          </ul>
        )}
      </div>
    </div>
  );
}
