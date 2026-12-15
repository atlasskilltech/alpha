/**
 * Hero title: the hero video plays inside the letters of ALPHA.
 * The letters are an SVG clip-path (<text> in #htClip) on the video. The clip text is given the same font,
 * size, letter spacing and baseline as the HTML text (.ht-text), so it sits exactly on it; it is fitted
 * again whenever the title changes size and once the fonts have loaded.
 */
import { Scope } from "./common";

export function initHeroTitle(scope: Scope) {
  const box = document.querySelector<HTMLElement>(".ht");
  const text = box?.querySelector<HTMLElement>(".ht-text");
  const base = box?.querySelector<HTMLElement>(".ht-base");
  const clip = box?.querySelector<SVGTextElement>(".ht-clip-text");
  const fill = box?.querySelector<HTMLElement>(".ht-fill");
  if (!box || !text || !base || !clip || !fill) return;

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
  };
  fit();
  const ro = new ResizeObserver(fit);
  ro.observe(text);
  scope.add(() => ro.disconnect());
  if (document.fonts?.ready) document.fonts.ready.then(fit).catch(() => {});
}
