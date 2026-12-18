/**
 * Home "How it works" art, radar sweep design: ALPHA in the middle of a stadium radar. A beam sweeps round and
 * each event name lights up as the beam passes it, then fades. One name per event (categories share a name).
 * Runs only while it is on screen.
 */
import { esc, Scope } from "./common";

const TAU = Math.PI * 2;
let names: string[] = [];
let repaint: (() => void) | null = null;

/** Sets the names (called when the event list loads). */
export function setRadarNames(list: string[]) {
  names = list;
  repaint?.();
}

export function initRadar(scope: Scope) {
  const box = document.getElementById("radar");
  if (!box) return;
  const beam = box.querySelector<HTMLElement>(".rd-beam")!;
  const layer = box.querySelector<HTMLElement>(".rd-names")!;
  let tags: HTMLElement[] = [];
  repaint = () => {
    layer.innerHTML = names.map((n) => `<span class="rd-tag"><b></b>${esc(n)}</span>`).join("");
    tags = [...layer.querySelectorAll<HTMLElement>(".rd-tag")];
  };
  repaint();
  scope.add(() => { repaint = null; });

  let on = true, t = 0, last = performance.now();
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(([e]) => { on = e.isIntersecting; });
    io.observe(box); scope.add(() => io.disconnect());
  }
  scope.raf((now) => {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!on) return;
    t += reduce ? 0 : dt;
    const w = box.clientWidth, h = box.clientHeight, n = tags.length || 1;
    const sweep = reduce ? 0 : (t * 1.1) % TAU;
    const sq = w < 700 ? .9 : .5; // phones: a taller, nearly round radar so names have room
    const R = Math.min(w * .46, h * .46 / sq, 470);
    beam.style.transform = `translate(-50%,-50%) scaleY(${sq}) rotate(${sweep}rad)`;
    tags.forEach((el, i) => {
      let x: number, y: number, ang: number;
      if (w >= 700) {
        ang = i * TAU / n;
        const rad = R * (.5 + (i % 3) * .19);
        x = Math.sin(ang) * rad; y = -Math.cos(ang) * rad * sq;
      } else { // phones: tidy rows, three above ALPHA and three below, two names per row
        const half = Math.ceil(n / 2), top = i < half, j = top ? i : i - half;
        const row = Math.floor(j / 2), side = j % 2 ? 1 : -1;
        x = side * w * .23 + (row % 2 ? 8 : -8) * side; y = (top ? -1 : 1) * (62 + row * 42);
        ang = Math.atan2(x, -y);
      }
      const d = ((sweep - ang) % TAU + TAU) % TAU, glow = reduce ? 1 : d < 1.6 ? 1 - d / 1.6 : 0;
      el.style.transform = `translate(-50%,-50%) translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${(.9 + glow * .15).toFixed(3)})`;
      el.style.opacity = (.3 + .7 * glow).toFixed(3);
      el.style.setProperty("--g", glow.toFixed(3));
    });
  });
}
