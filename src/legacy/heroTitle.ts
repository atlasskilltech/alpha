/**
 * Hero title: the hero video plays inside the letters of ALPHA.
 * The letters are an SVG clip-path (<text> in #htClip) on a canvas. The clip text is given the same font,
 * size, letter spacing and baseline as the HTML text (.ht-text), so it sits exactly on it; it is fitted
 * again whenever the title changes size and once the fonts have loaded.
 *
 * There is only one video (#heroVideo, the background). Each of its frames is copied onto the canvas, cut to
 * the part of the video that lies under the letters, so the letters always show the same moment and the same
 * place as the background (a second <video> drifted out of sync and doubled the decoding work).
 */
import { Scope } from "./common";

type Frame = { el: CanvasImageSource; w: number; h: number };

export function initHeroTitle(scope: Scope) {
  const box = document.querySelector<HTMLElement>(".ht");
  const text = box?.querySelector<HTMLElement>(".ht-text");
  const base = box?.querySelector<HTMLElement>(".ht-base");
  const clip = box?.querySelector<SVGTextElement>(".ht-clip-text");
  const fill = box?.querySelector<HTMLElement>(".ht-fill");
  const cv = box?.querySelector<HTMLCanvasElement>(".ht-video");
  const hero = document.querySelector<HTMLElement>(".hero");
  const video = document.getElementById("heroVideo") as HTMLVideoElement | null;
  if (!box || !text || !base || !clip || !fill) return;

  // where the letter box sits inside the hero (layout position, without the scroll/tilt transforms)
  let fx = 0, fy = 0, fw = 0, fh = 0, hw = 0, hh = 0;
  const measure = () => {
    if (!hero) return;
    let x = 0, y = 0, el: HTMLElement | null = fill;
    while (el && el !== hero) { x += el.offsetLeft; y += el.offsetTop; el = el.offsetParent as HTMLElement | null; }
    if (el !== hero) { // offsetParent chain skipped the hero: fall back to the on-screen boxes
      const a = fill.getBoundingClientRect(), b = hero.getBoundingClientRect();
      x = a.left - b.left; y = a.top - b.top;
    }
    fx = x; fy = y; fw = fill.offsetWidth; fh = fill.offsetHeight; hw = hero.clientWidth; hh = hero.clientHeight;
    if (cv) {
      const dpr = Math.min(devicePixelRatio || 1, 1.5);
      const w = Math.max(1, Math.round(fw * dpr)), h = Math.max(1, Math.round(fh * dpr));
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    }
  };

  const ctx = cv?.getContext("2d", { alpha: false }) || null;
  let last: Frame | null = null;
  /** Copies the part of the frame (shown object-fit:cover over the hero) that lies under the letters. */
  const draw = (f: Frame | null) => {
    if (!ctx || !cv || !f || !f.w || !f.h || !hw || !hh) return;
    last = f;
    const s = Math.max(hw / f.w, hh / f.h);
    const ox = (hw - f.w * s) / 2, oy = (hh - f.h * s) / 2;
    try { ctx.drawImage(f.el, (fx - ox) / s, (fy - oy) / s, fw / s, fh / s, 0, 0, cv.width, cv.height); } catch { /* not decodable yet */ }
  };
  const videoFrame = (): Frame | null =>
    video && video.readyState >= 2 ? { el: video, w: video.videoWidth, h: video.videoHeight } : null;

  const fit = () => {
    const cs = getComputedStyle(text);
    // the video box (.ht-fill) reaches a little past the title on every side, because the letters do;
    // the clip is measured from the corner of that box
    clip.setAttribute("x", String(-fill.offsetLeft));
    clip.setAttribute("y", String(base.offsetTop - fill.offsetTop)); // the baseline
    clip.style.fontFamily = cs.fontFamily;
    clip.style.fontSize = cs.fontSize;
    clip.style.fontWeight = cs.fontWeight;
    clip.style.fontStyle = cs.fontStyle;
    clip.style.letterSpacing = cs.letterSpacing;
    clip.style.fontKerning = cs.fontKerning;
    box.classList.add("ht-ready");
    measure();
    draw(videoFrame() || last);
  };
  fit();
  const ro = new ResizeObserver(fit);
  ro.observe(text);
  if (hero) ro.observe(hero);
  scope.add(() => ro.disconnect());
  if (document.fonts?.ready) document.fonts.ready.then(fit).catch(() => {});

  if (!ctx || !video) return;
  let alive = true;
  scope.add(() => { alive = false; });

  // until the video plays, the letters show its poster, like the background does
  if (video.poster) {
    const img = new Image();
    img.onload = () => { if (alive && !videoFrame()) draw({ el: img, w: img.naturalWidth, h: img.naturalHeight }); };
    img.src = video.poster;
  }

  // only copy frames while the title is on screen
  let onScreen = true;
  const io = new IntersectionObserver(([en]) => { onScreen = en.isIntersecting; if (onScreen) kick(); });
  io.observe(box);
  scope.add(() => io.disconnect());

  // one copy per decoded video frame where the browser can tell us (requestVideoFrameCallback), else per paint
  type RVFC = (cb: () => void) => number;
  const rvfc = (video as unknown as { requestVideoFrameCallback?: RVFC }).requestVideoFrameCallback?.bind(video);
  const cancelRvfc = (video as unknown as { cancelVideoFrameCallback?: (id: number) => void }).cancelVideoFrameCallback?.bind(video);
  let pending = 0, usingRaf = false;
  const tick = () => {
    pending = 0;
    if (!alive) return;
    if (onScreen && !document.hidden) draw(videoFrame());
    if (!video.paused && !video.ended && onScreen) schedule();
  };
  const schedule = () => {
    if (pending || !alive) return;
    if (rvfc) pending = rvfc(tick);
    else { usingRaf = true; pending = requestAnimationFrame(tick); }
  };
  const kick = () => { draw(videoFrame()); schedule(); };
  scope.add(() => {
    if (!pending) return;
    if (usingRaf) cancelAnimationFrame(pending); else cancelRvfc?.(pending);
  });
  scope.on(video, "play", kick);
  scope.on(video, "playing", kick);
  scope.on(video, "seeked", () => draw(videoFrame()));
  scope.on(video, "loadeddata", () => draw(videoFrame()));
  if (!video.paused) kick();
}
