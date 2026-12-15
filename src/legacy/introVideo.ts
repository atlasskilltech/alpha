/**
 * Opening screen of the home page: the ALPHA intro video plays once, stops on its last
 * frame (panther, ALPHA, "Rule the game"), then "Enter the arena" appears under it.
 * Also plays the first-page music, and the Enter button lifts the screen.
 */
import { api, Scope } from "./common";

/** Show the Enter button this many seconds before the video ends ("Rule the game" is on screen by then). */
const BUTTON_LEAD = 1.0;
/** If the video cannot play (slow network, blocked autoplay), show the button after this many ms anyway. */
const FALLBACK_MS = 9000;

export function initIntroVideo(scope: Scope) {
  const intro = document.getElementById("intro");
  if (!intro) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) { intro.style.display = "none"; return; } // the intro shows on every visit to the first page
  // Events / Legacy in another page's menu open "/#events": go straight to that section, no intro
  const target = /^#[\w-]+$/.test(location.hash) ? document.getElementById(location.hash.slice(1)) : null;
  if (target) {
    intro.style.display = "none";
    // the events load after the page, which moves the section: scroll to it again once they are in
    scope.timeout(() => target.scrollIntoView(), 50);
    scope.timeout(() => target.scrollIntoView(), 900);
    return;
  }
  document.body.classList.add("intro-on");
  scope.add(() => document.body.classList.remove("intro-on"));

  const video = intro.querySelector<HTMLVideoElement>(".iv-video")!;
  const enter = intro.querySelector<HTMLButtonElement>(".i-enter")!;
  let alive = true, shown = false, done = false;
  scope.add(() => { alive = false; video.pause(); });

  const show = () => { if (shown || !alive) return; shown = true; intro.classList.add("ready"); };
  // video could not start (blocked autoplay, error, very slow network): rest on its last frame,
  // as if the animation had already finished. A video that is already playing just carries on.
  const settle = () => {
    if (!alive) return;
    if (!video.currentTime) { video.pause(); if (video.dataset.end) video.poster = video.dataset.end; }
    show();
  };

  scope.on(video, "timeupdate", () => {
    if (video.duration && video.currentTime >= video.duration - BUTTON_LEAD) show();
  });
  scope.on(video, "ended", show);
  // the file is not on S3 (yet): play the site's own copy instead, once
  const local = (url: string) => "/static/media/" + url.split("/media/").pop();
  let triedLocal = false;
  const blocked = (e: unknown) => { if ((e as DOMException)?.name === "NotAllowedError") settle(); }; // autoplay refused
  const onError = () => {
    if (!alive) return;
    if (triedLocal || !video.src || video.src.includes(location.host)) { settle(); return; }
    triedLocal = true;
    if (video.dataset.end) video.dataset.end = local(video.dataset.end);
    video.poster = local(video.poster);
    video.src = local(video.src);
    const again = video.play();
    if (again && again.catch) again.catch(blocked);
  };
  scope.on(video, "error", onError);
  // tall screens only: the video's own background, mirrored above and below it (see HomeIntroVideo.css)
  const bg = intro.querySelector<HTMLElement>(".iv-bg");
  const tall = matchMedia("(max-aspect-ratio: 1/1)");
  let bgLoaded = false;
  const loadBg = () => {
    if (bgLoaded || !bg?.dataset.src || !tall.matches) return;
    bgLoaded = true;
    const put = (url: string, retry: boolean) => {
      const img = new Image();
      img.onload = () => { if (alive) bg.style.backgroundImage = `url("${url}")`; };
      if (retry) img.onerror = () => put(local(url), false);
      img.src = url;
    };
    put(bg.dataset.src, true);
  };
  loadBg();
  scope.on(tall, "change", loadBg);
  scope.timeout(() => { if (!shown) settle(); }, FALLBACK_MS);

  video.muted = true; // required for autoplay
  if (video.error) onError(); // it failed to load before this script ran
  else {
    const p = video.play();
    if (p && p.catch) p.catch(blocked);
  }

  // First-page music: plays as soon as the first page opens. No controls, no name shown.
  // Browsers only allow sound after a visitor interacts, so if the browser blocks it,
  // the music starts at the first click, tap, scroll or key press.
  let song: HTMLAudioElement | null = null, entered = false;
  const EVS = ["pointerdown", "keydown", "touchstart", "wheel"];
  let go: (() => void) | null = null;
  const unhook = () => { if (go) { const g2 = go; EVS.forEach((ev) => document.removeEventListener(ev, g2, true)); go = null; } };
  function startMusic() {
    if (entered || song) return;
    api<{ url?: string }>("/api/music/current").then((j) => {
      if (!j.url || entered || song || !alive) return;
      const a = new Audio(j.url);
      a.loop = true; a.volume = 0.7;
      const pl = a.play();
      if (pl && pl.catch) pl.catch(() => {
        unhook();
        go = () => { unhook(); if (!entered) startMusic(); };
        EVS.forEach((ev) => document.addEventListener(ev, go!, { capture: true, passive: true }));
      });
      song = a;
      if (entered) stopMusic();
    }).catch(() => {});
  }
  function stopMusic() {
    if (song) { song.pause(); song.removeAttribute("src"); song.load(); song = null; }
  }
  startMusic();
  scope.add(() => { entered = true; unhook(); stopMusic(); });

  function finish() {
    if (done) return; done = true;
    entered = true; stopMusic(); // Enter stops the first-page music at once
    sessionStorage.setItem("alpha_intro", "1");
    intro!.classList.add("leave");
    scope.timeout(() => { alive = false; video.pause(); intro!.style.display = "none"; document.body.classList.remove("intro-on"); }, 850);
  }
  scope.on(enter, "click", finish);
}
