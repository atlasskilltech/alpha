/**
 * Site-wide custom cursor (laptops / desktops with a mouse), "target lock" design: a small crosshair with four
 * corner brackets. Over a link, button or card the brackets jump out and lock onto it, turn red and show LOCKED.
 * Text fields keep the normal text cursor so typing is easy. Phones and tablets are left alone.
 */
import type { Scope } from "./common";

const HOT = "a, button, [role=button], summary, select, label.chip, input[type=submit], input[type=button], input[type=checkbox], input[type=radio], .spine, .tape, .book, .card.spot, .ev, .shot";
const TEXT = "input:not([type=submit]):not([type=button]):not([type=checkbox]):not([type=radio]), textarea, [contenteditable=true]";
const SIZE = 36;

export function initCursor(scope: Scope) {
  if (!matchMedia("(pointer: fine)").matches || document.querySelector(".cur-lock")) return;
  document.body.classList.add("has-cursor");
  const box = document.createElement("div"); box.className = "cur-lock"; box.setAttribute("aria-hidden", "true");
  box.innerHTML = '<i class="tl"></i><i class="tr"></i><i class="bl"></i><i class="br"></i><b>LOCKED</b>';
  const dot = document.createElement("div"); dot.className = "cur-cross"; dot.setAttribute("aria-hidden", "true");
  document.body.append(box, dot);
  scope.add(() => { box.remove(); dot.remove(); document.body.classList.remove("has-cursor"); });

  let mx = innerWidth / 2, my = innerHeight / 2, x = mx, y = my, w = SIZE, h = SIZE;
  let hot: HTMLElement | null = null, seen = false, text = false;
  const show = (on: boolean) => { box.style.opacity = dot.style.opacity = on ? "1" : "0"; };

  scope.on(window, "pointermove", (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    mx = e.clientX; my = e.clientY;
    if (!seen) { seen = true; x = mx; y = my; }
    dot.style.transform = `translate3d(${mx}px, ${my}px, 0)`;
    show(!text);
  }, { passive: true });
  scope.on(document, "pointerover", (e: PointerEvent) => {
    const t = e.target as Element;
    text = !!t.closest?.(TEXT);
    const h = text ? null : t.closest?.<HTMLElement>(HOT) || null;
    if (h) { const r = h.getBoundingClientRect(); hot = r.width < 640 && r.height < 420 ? h : null; } else hot = null;
    box.classList.toggle("on", !!h);
    show(seen && !text);
  });
  scope.on(document, "pointerleave", () => show(false));
  scope.on(window, "blur", () => show(false));
  scope.on(document, "pointerdown", () => { box.classList.remove("hit"); void box.offsetWidth; box.classList.add("hit"); });

  scope.raf(() => {
    let tx = mx, ty = my, tw = SIZE, th = SIZE;
    if (hot && hot.isConnected) {
      const r = hot.getBoundingClientRect();
      tw = r.width + 16; th = r.height + 16; tx = r.left + r.width / 2; ty = r.top + r.height / 2;
    }
    const k = hot ? .25 : .35;
    x += (tx - x) * k; y += (ty - y) * k; w += (tw - w) * .22; h += (th - h) * .22;
    box.style.transform = `translate3d(${x - w / 2}px, ${y - h / 2}px, 0)`;
    box.style.width = `${w}px`; box.style.height = `${h}px`;
  });
}
