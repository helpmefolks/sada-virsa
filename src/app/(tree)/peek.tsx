"use client";

import { useEffect, useRef } from "react";

// Resting the mouse on someone's photo shows the whole picture beside it, wherever frames are used.
// Touch screens have no hover, so nothing changes there.
export function Peek() {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const peek = box.current!;
    const img = peek.querySelector("img")!;
    let frame: Element | null = null;
    let timer = 0;
    const hide = () => {
      clearTimeout(timer);
      frame = null;
      if (peek.matches(":popover-open")) peek.hidePopover();
    };
    const show = async () => {
      const over = frame;
      if (!over) return;
      img.src = over.getAttribute("data-whole")!;
      await img.decode().catch(() => {});
      // The mouse may have moved on, or the photo may not have opened
      if (over !== frame || !over.isConnected || !img.naturalWidth) return;
      peek.showPopover(); // above everything, the big window too
      const f = over.getBoundingClientRect();
      const { offsetWidth: w, offsetHeight: h } = peek;
      const right = f.right + 14;
      const left = f.left - 14 - w;
      const x = right + w <= innerWidth - 10 ? right : left >= 10 ? left : innerWidth - 10 - w;
      const y = Math.max(10, Math.min(f.top + f.height / 2 - h / 2, innerHeight - 10 - h));
      peek.style.translate = `${x}px ${y}px`;
    };
    const over = (e: PointerEvent) => {
      const next = e.pointerType === "mouse" && !e.buttons ? (e.target as Element).closest("[data-whole]") : null;
      if (next === frame) return;
      hide();
      frame = next;
      if (next) timer = window.setTimeout(show, 180);
    };
    const stop = new AbortController();
    const { signal } = stop;
    document.addEventListener("pointerover", over, { signal });
    document.documentElement.addEventListener("pointerleave", hide, { signal });
    for (const kind of ["pointerdown", "wheel", "keydown"]) document.addEventListener(kind, hide, { signal, capture: true, passive: true });
    return () => {
      stop.abort();
      hide();
    };
  }, []);
  return (
    <div ref={box} popover="manual" className="peek" aria-hidden="true">
      <img alt="" />
    </div>
  );
}
