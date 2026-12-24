// Petals fall once when someone joins the tree. On top of everything, open windows too.
export function petals() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const box = document.createElement("div");
  box.className = "petals";
  box.popover = "manual";
  box.ariaHidden = "true";
  for (let i = 0; i < 22; i++) {
    const petal = document.createElement("i");
    const some = (from: number, to: number) => from + Math.random() * (to - from);
    petal.style.cssText = `left:${some(2, 98)}%;--drift:${some(-90, 90)}px;--turn:${some(-500, 500)}deg;animation-duration:${some(2.2, 3.6)}s;animation-delay:${some(0, 0.7)}s;background:${["#f3a52c", "#f7c14b", "#e8792b"][i % 3]}`;
    box.append(petal);
  }
  document.body.append(box);
  box.showPopover();
  setTimeout(() => box.remove(), 4500);
}
