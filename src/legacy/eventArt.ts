/**
 * Per-sport art for the event cards: a background photo (public/static/media/events/<sport>.webp) and a small
 * animated scene (SVG + SMIL) that shows the sport being played. Events are matched to a sport by slug or name,
 * so an event the organisers add later (e.g. "Box Cricket") still gets the right art.
 */
import { media } from "@/lib/media";

export type Sport =
  | "table-tennis" | "f1-simulator" | "fifa" | "valorant" | "bgmi" | "pool" | "laser-tag" | "vr-arcade"
  | "football" | "cricket" | "pickleball" | "basketball" | "badminton" | "1v1" | "spikeball";

// first match wins: more specific names come before general ones (FIFA before football)
const MATCH: [Sport, RegExp][] = [
  ["table-tennis", /table[\s-]?tennis|ping[\s-]?pong|\btt\b|spin\s*(&|and)\s*smash/],
  ["f1-simulator", /\bf1\b|simulator|racing|formula|overdrive/],
  ["fifa", /fifa|e-?football|\bpes\b|\bfc ?2\d\b/],
  ["valorant", /valorant|counter[\s-]?strike|\bcs ?2\b|\bcsgo\b|5\s?v\s?5/],
  ["bgmi", /bgmi|pubg|free[\s-]?fire|battle(ground|\s?royale)/],
  ["pool", /\bpool\b|billiard|snooker|\bcue\b/],
  ["laser-tag", /laser/],
  ["vr-arcade", /\bvr\b|arcade|virtual/],
  ["1v1", /\b1\s?v\s?1\b/],
  ["pickleball", /pickle|padel|dink|rally royale/],
  ["basketball", /basket/],
  ["badminton", /badminton|shuttle/],
  ["spikeball", /spike|roundnet/],
  ["cricket", /cricket|beyond the boundary|six[\s-]a[\s-]side/],
  ["football", /football|futsal|soccer|last whistle/],
];

/** Sports with a photo from the organisers. The others show the scene on the themed gradient. */
const PHOTOS: Partial<Record<Sport, string>> = {
  "table-tennis": "table-tennis", "f1-simulator": "f1-simulator", fifa: "fifa", valorant: "valorant",
  bgmi: "bgmi", pool: "pool", "vr-arcade": "vr-arcade", football: "football", cricket: "cricket",
  pickleball: "pickleball", "1v1": "1v1", spikeball: "spikeball",
};
// where each photo's subject sits, so the crop keeps it in view on any card size
const FOCUS: Partial<Record<Sport, string>> = {
  "table-tennis": "50% 40%", "f1-simulator": "45% 50%", fifa: "50% 35%", valorant: "55% 30%", bgmi: "40% 50%",
  pool: "60% 50%", "vr-arcade": "50% 55%", football: "50% 60%", cricket: "50% 55%", pickleball: "40% 55%",
  "1v1": "60% 50%", spikeball: "40% 70%",
};

export function sportOf(ev: { slug?: string; name?: string; description?: string }): Sport | null {
  // slug and name first; the description only when they name no sport (e.g. "Rally Royale" + "Padel mixed doubles")
  for (const s of [`${ev.slug || ""} ${ev.name || ""}`, ev.description || ""]) {
    const t = s.toLowerCase();
    for (const [k, re] of MATCH) if (re.test(t)) return k;
  }
  return null;
}

/** The card's background photo, or "" when the sport has none. Falls back to the site's own copy if S3 has none. */
export function eventPhoto(sport: Sport | null): string {
  const file = sport && PHOTOS[sport];
  if (!file) return "";
  const local = `/static/media/events/${file}.webp`;
  return `<div class="tape-bg" aria-hidden="true"><img src="${media(`events/${file}.webp`)}" alt="" loading="lazy" decoding="async"
    style="object-position:${FOCUS[sport!] || "50% 50%"}" onerror="this.onerror=null;this.src='${local}'"></div>`;
}

/* ---------- scenes: viewBox 220 x 80, drawn with the site's colours ---------- */

const R = 'repeatCount="indefinite"';

/** A ball on a looping path, with two fading ghosts behind it for a motion trail. */
function ball(path: string, dur: number, r = 4, cls = "ball", extra = "") {
  return [0, 0.07, 0.14].map((lag, i) => {
    const op = [0.16, 0.36, 1][i], rr = (r * [0.7, 0.85, 1][i]).toFixed(1);
    return `<circle class="${cls}" r="${rr}" style="opacity:${op}"${extra}><animateMotion dur="${dur}s" begin="-${(0.14 - lag).toFixed(2)}s" ${R} path="${path}"/></circle>`;
  }).join("");
}

/** A ball that travels a path once per cycle (keyTimes 0..at), rests, fades, then starts again. */
function shot(path: string, dur: number, at: number, r: number, cls: string, fade = 0.9) {
  return `<circle class="${cls}" r="${r}">
    <animateMotion dur="${dur}s" ${R} path="${path}" keyPoints="0;1;1" keyTimes="0;${at};1" calcMode="linear"/>
    <animate attributeName="opacity" dur="${dur}s" ${R} values="1;1;0;0" keyTimes="0;${fade};${Math.min(fade + 0.05, 0.99)};1"/></circle>`;
}

/** A ring that bursts out from (x, y) at fraction t of the cycle. */
function burst(x: number, y: number, t: number, dur: number, max = 14) {
  const a = Math.max(t, 0.001), b = Math.min(a + 0.01, 0.98), c = Math.min(a + 0.16, 0.99);
  const k = `keyTimes="0;${a};${b};${c};1"`;
  return `<circle class="hit" cx="${x}" cy="${y}" r="2">
    <animate attributeName="r" dur="${dur}s" ${R} values="2;2;2;${max};${max}" ${k}/>
    <animate attributeName="opacity" dur="${dur}s" ${R} values="0;0;1;0;0" ${k}/></circle>`;
}

function figure(x: number, flip = false) {
  const s = flip ? -1 : 1;
  return `<g class="ln" transform="translate(${x} 0)"><circle cx="0" cy="30" r="6"/>
    <path d="M0,36 V52 M0,52 L${-6 * s},66 M0,52 L${6 * s},66 M0,41 L${8 * s},47 M0,41 L${-7 * s},46"/></g>`;
}

const SCENES: Record<Sport, () => string> = {
  "table-tennis": () => `
    <line class="ln" x1="18" y1="64" x2="202" y2="64"/><line class="ac thick" x1="110" y1="46" x2="110" y2="64"/>
    <g transform="translate(16 42)"><g><ellipse class="pad" rx="7" ry="8"/><line class="ln" x1="0" y1="8" x2="0" y2="16"/>
      <animateTransform attributeName="transform" type="rotate" values="-25;15;-25" dur="1.8s" ${R}/></g></g>
    <g transform="translate(204 42)"><g><ellipse class="pad" rx="7" ry="8"/><line class="ln" x1="0" y1="8" x2="0" y2="16"/>
      <animateTransform attributeName="transform" type="rotate" values="15;-25;15" dur="1.8s" ${R}/></g></g>
    ${ball("M28,40 Q90,4 150,64 Q170,34 192,40 Q130,4 70,64 Q50,34 28,40", 1.8, 4)}`,

  "f1-simulator": () => `
    ${[14, 26, 38, 48].map((y, i) => `<line class="streak" x1="0" y1="${y}" x2="${30 + i * 8}" y2="${y}">
      <animateTransform attributeName="transform" type="translate" values="230 0;-60 0" dur="${0.5 + i * 0.13}s" begin="-${i * 0.2}s" ${R}/></line>`).join("")}
    <line class="ln" x1="0" y1="68" x2="220" y2="68"/>
    <line class="ac" x1="0" y1="75" x2="220" y2="75" stroke-dasharray="14 10"><animate attributeName="stroke-dashoffset" from="0" to="24" dur=".3s" ${R}/></line>
    <g><animateTransform attributeName="transform" type="translate" values="0 0;0 -1;0 0;0 .5;0 0" dur=".25s" ${R}/>
      <path class="car" d="M62,58 L66,46 L72,46 L74,52 L96,50 L110,44 L124,44 L130,50 L156,52 L170,58 Z"/>
      <path class="ac" d="M110,44 L116,38 L122,44"/>
      ${[84, 150].map((x) => `<g transform="translate(${x} 60)"><circle class="wheel" r="7"/><circle class="ac" r="4" stroke-dasharray="3 3">
        <animateTransform attributeName="transform" type="rotate" from="0" to="360" dur=".25s" ${R}/></circle></g>`).join("")}
    </g>`,

  fifa: () => `
    <rect class="ln" x="36" y="6" width="148" height="62" rx="5"/><line class="ln" x1="110" y1="6" x2="110" y2="68"/>
    <circle class="ln" cx="110" cy="37" r="11"/><rect class="ln" x="36" y="25" width="10" height="24"/><rect class="ln" x="174" y="25" width="10" height="24"/>
    <path class="ln" d="M96,68 L92,76 H128 L124,68"/>
    ${[[70, 22], [92, 52], [142, 30]].map(([x, y]) => `<circle class="dot" cx="${x}" cy="${y}" r="3.5"/>`).join("")}
    ${[[128, 50], [158, 22]].map(([x, y]) => `<circle class="dot alt" cx="${x}" cy="${y}" r="3.5"/>`).join("")}
    ${shot("M70,22 L92,52 L142,30 L180,37", 3, 0.6, 3, "ball", 0.86)}
    <text class="flash" x="110" y="42" text-anchor="middle">GOAL!
      <animate attributeName="opacity" dur="3s" ${R} values="0;0;1;1;0" keyTimes="0;.6;.64;.86;.9"/></text>`,

  valorant: () => `
    ${[[48, 42], [110, 24], [172, 48]].map(([x, y], i) => `<rect class="target" x="${x - 6}" y="${y - 6}" width="12" height="12" transform="rotate(45 ${x} ${y})">
      <animate attributeName="opacity" dur="3s" ${R} values="1;1;.25;1" keyTimes="0;${[0.12, 0.45, 0.78][i]};${[0.16, 0.49, 0.82][i]};1"/></rect>`).join("")}
    ${burst(48, 42, 0.12, 3, 16)}${burst(110, 24, 0.45, 3, 16)}${burst(172, 48, 0.78, 3, 16)}
    <g><animateTransform attributeName="transform" type="translate" dur="3s" ${R} calcMode="spline"
        values="48 42;48 42;110 24;110 24;172 48;172 48;48 42" keyTimes="0;.12;.33;.45;.66;.78;1"
        keySplines=".2 .8 .2 1;.4 0 .2 1;.2 .8 .2 1;.4 0 .2 1;.2 .8 .2 1;.4 0 .2 1"/>
      <circle class="ac" r="11"/><path class="ac thick" d="M-17,0 H-7 M7,0 H17 M0,-17 V-7 M0,7 V17"/><circle class="dot" r="1.6"/></g>`,

  bgmi: () => `
    ${[44, 88, 132, 176].map((x) => `<line class="grid" x1="${x}" y1="0" x2="${x}" y2="80"/>`).join("")}
    ${[20, 40, 60].map((y) => `<line class="grid" x1="0" y1="${y}" x2="220" y2="${y}"/>`).join("")}
    <circle class="ln" cx="120" cy="44" r="32" stroke-dasharray="4 5"/>
    <circle class="zone" cx="120" cy="44" r="30"><animate attributeName="r" values="30;12;12;30" keyTimes="0;.7;.92;1" dur="5s" ${R}/></circle>
    <g><animateTransform attributeName="transform" type="translate" values="-30 0;250 0" dur="5s" ${R}/>
      <line class="trail" x1="-60" y1="12" x2="-6" y2="12"/><path class="plane" d="M0,12 L-12,8 L-16,8 L-12,12 L-16,16 L-12,16 Z M-6,12 L-10,4 L-8,4 L-2,11 Z M-6,12 L-10,20 L-8,20 L-2,13 Z"/></g>
    <g><animateTransform attributeName="transform" type="translate" values="60 6;92 44;92 44" keyTimes="0;.75;1" dur="5s" ${R}/>
      <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.1;.75;.85" dur="5s" ${R}/>
      <path class="ac" d="M-8,0 Q0,-10 8,0 Z M-8,0 L0,10 M8,0 L0,10"/><circle class="dot" cy="11" r="2"/></g>`,

  pool: () => `
    <rect class="rail" x="8" y="6" width="204" height="68" rx="9"/>
    ${[[14, 12], [110, 9], [206, 12], [14, 68], [110, 71], [206, 68]].map(([x, y]) => `<circle class="pocket" cx="${x}" cy="${y}" r="5"/>`).join("")}
    <g transform="rotate(-16.2 50 57)"><line class="cue" x1="-30" y1="57" x2="43" y2="57">
      <animateTransform attributeName="transform" type="translate" values="-6 0;-16 0;0 0;0 0;-6 0" keyTimes="0;.14;.2;.9;1" dur="3.2s" ${R}/></line></g>
    <circle class="ball" cx="50" cy="57" r="4.5">
      <animateTransform attributeName="transform" type="translate" values="0 0;0 0;62.3 -17.8;62.3 -17.8;0 0;0 0" keyTimes="0;.2;.45;.9;.97;1" dur="3.2s" ${R}/>
      <animate attributeName="opacity" values="1;1;0;0;1" keyTimes="0;.86;.9;.97;1" dur="3.2s" ${R}/></circle>
    <circle class="ball alt" cx="120" cy="37" r="4.5">
      <animateTransform attributeName="transform" type="translate" values="0 0;0 0;86 -25;86 -25;0 0;0 0" keyTimes="0;.45;.72;.95;.97;1" dur="3.2s" ${R}/>
      <animate attributeName="opacity" values="1;1;0;0;1" keyTimes="0;.72;.76;.97;1" dur="3.2s" ${R}/></circle>
    ${burst(116, 38, 0.45, 3.2, 10)}`,

  "laser-tag": () => `
    ${figure(24)}${figure(196, true)}
    <line class="laser" x1="34" y1="47" x2="186" y2="30" stroke-dasharray="34 400">
      <animate attributeName="stroke-dashoffset" values="34;-160;-160" keyTimes="0;.35;1" dur="2.4s" ${R}/></line>
    <line class="laser alt" x1="186" y1="47" x2="34" y2="30" stroke-dasharray="34 400">
      <animate attributeName="stroke-dashoffset" values="34;34;-160;-160" keyTimes="0;.5;.85;1" dur="2.4s" ${R}/></line>
    ${burst(194, 30, 0.33, 2.4, 12)}${burst(26, 30, 0.83, 2.4, 12)}`,

  "vr-arcade": () => `
    ${[[30, 18], [52, 60], [168, 14], [190, 56], [40, 38], [180, 36]].map(([x, y], i) => `<rect class="pixel" x="${x}" y="${y}" width="6" height="6">
      <animate attributeName="opacity" values="0;1;0" dur="${1.2 + (i % 3) * 0.4}s" begin="-${i * 0.3}s" ${R}/></rect>`).join("")}
    <g><animateTransform attributeName="transform" type="translate" values="0 0;0 -3;0 0" dur="2.4s" ${R}/>
      <path class="ln" d="M70,40 H52 M150,40 H168"/>
      <rect class="visor" x="70" y="22" width="80" height="36" rx="12"/>
      ${[95, 125].map((x) => `<circle class="ac" cx="${x}" cy="40" r="10" stroke-dasharray="12 5">
        <animateTransform attributeName="transform" type="rotate" from="0 ${x} 40" to="360 ${x} 40" dur="3s" ${R}/></circle>`).join("")}
      <line class="scan" x1="74" y1="24" x2="74" y2="56"><animateTransform attributeName="transform" type="translate" values="0 0;72 0;0 0" dur="2.4s" ${R}/></line></g>`,

  football: () => `
    <line class="ln" x1="0" y1="66" x2="220" y2="66"/>
    ${figure(26)}
    <rect class="ln" x="172" y="24" width="38" height="42"/>
    <g><animateTransform attributeName="transform" type="translate" values="0 0;0 0;3 0;-1 0;0 0" keyTimes="0;.55;.6;.68;.75" dur="2.6s" ${R}/>
      ${[180, 188, 196, 204].map((x) => `<line class="net" x1="${x}" y1="24" x2="${x}" y2="66"/>`).join("")}
      ${[32, 40, 48, 56].map((y) => `<line class="net" x1="172" y1="${y}" x2="210" y2="${y}"/>`).join("")}</g>
    ${shot("M36,62 Q110,-8 192,44", 2.6, 0.55, 4.5, "ball", 0.86)}`,

  cricket: () => `
    <line class="ln" x1="0" y1="66" x2="220" y2="66"/><line class="ln" x1="174" y1="58" x2="174" y2="70"/>
    ${[186, 192, 198].map((x) => `<line class="stump" x1="${x}" y1="40" x2="${x}" y2="66"/>`).join("")}
    <g><animateTransform attributeName="transform" type="translate" values="0 0;0 0;12 -18;12 -18;0 0" keyTimes="0;.56;.7;.92;1" dur="2.6s" ${R}/>
      <animate attributeName="opacity" values="1;1;0;0;1" keyTimes="0;.66;.74;.96;1" dur="2.6s" ${R}/>
      <line class="bail" x1="185" y1="38" x2="199" y2="38"/></g>
    ${shot("M22,22 L124,64 L190,50", 2.6, 0.56, 3.5, "ball", 0.7)}
    ${burst(190, 50, 0.56, 2.6, 14)}`,

  pickleball: () => `
    <line class="ln" x1="14" y1="66" x2="206" y2="66"/>
    <rect class="ln" x="107" y="42" width="6" height="24"/><line class="ac thick" x1="104" y1="42" x2="116" y2="42"/>
    ${[18, 202].map((x, i) => `<g transform="translate(${x} 44)"><g><rect class="pad" x="-6" y="-9" width="12" height="15" rx="4"/><line class="ln" x1="0" y1="6" x2="0" y2="14"/>
      <animateTransform attributeName="transform" type="rotate" values="${i ? "15;-25;15" : "-25;15;-25"}" dur="2s" ${R}/></g></g>`).join("")}
    ${ball("M28,44 Q80,4 150,66 Q170,38 192,44 Q140,4 70,66 Q50,38 28,44", 2, 4.5, "ball lime")}`,

  basketball: () => `
    <line class="ln" x1="0" y1="70" x2="220" y2="70"/>
    <line class="ln thick" x1="200" y1="12" x2="200" y2="42"/><line class="ln" x1="200" y1="34" x2="192" y2="34"/>
    <g><animateTransform attributeName="transform" type="translate" values="0 0;0 0;0 3;0 0" keyTimes="0;.62;.7;.8" dur="2.6s" ${R}/>
      <path class="net" d="M172,34 L176,50 H188 L192,34 M177,34 L180,50 M187,34 L184,50"/></g>
    <ellipse class="rim" cx="182" cy="34" rx="10" ry="3"/>
    ${shot("M28,62 Q100,-30 182,30 L182,66", 2.6, 0.7, 6, "ball orange", 0.84)}`,

  badminton: () => `
    <line class="ln" x1="10" y1="68" x2="210" y2="68"/>
    <line class="ln" x1="110" y1="26" x2="110" y2="68"/><rect class="netband" x="108" y="26" width="4" height="18"/>
    <g><animateMotion dur="2.4s" ${R} rotate="auto" path="M22,60 Q110,-34 198,52 Q110,-34 22,60"/>
      <path class="shuttle" d="M-2,0 L-14,-6 L-14,6 Z"/><circle class="ball" cx="1" cy="0" r="3"/></g>`,

  "1v1": () => `
    <line class="ln" x1="0" y1="68" x2="220" y2="68"/>
    <g><animateTransform attributeName="transform" type="translate" values="0 0;5 0;0 0" dur="1.6s" ${R}/>${figure(44)}</g>
    <g><animateTransform attributeName="transform" type="translate" values="0 0;-5 0;0 0" dur="1.6s" begin="-.8s" ${R}/>${figure(176, true)}</g>
    <text class="vs" x="110" y="26" text-anchor="middle">VS<animate attributeName="opacity" values=".4;1;.4" dur="1.6s" ${R}/></text>
    ${ball("M64,62 C90,44 130,44 156,62 C130,74 90,74 64,62", 1.6, 4)}`,

  spikeball: () => `
    <path class="ln" d="M86,58 L80,72 M134,58 L140,72 M110,60 V74"/>
    <ellipse class="ac thick" cx="110" cy="56" rx="30" ry="7"/>
    <ellipse class="ln" cx="110" cy="56" rx="24" ry="4.5" stroke-dasharray="3 3">
      <animate attributeName="ry" values="4.5;2;4.5;4.5;2;4.5;4.5" keyTimes="0;.25;.32;.7;.75;.82;1" dur="2.4s" ${R}/></ellipse>
    ${ball("M18,20 Q70,8 104,54 Q140,6 204,22 Q150,8 116,54 Q80,6 18,20", 2.4, 5, "ball yellow")}`,
};

/** Fallback for an event with no matching sport: the old cassette reels. */
const REELS = `<div class="tape-reels" aria-hidden="true"><i></i><i></i></div>`;

export function eventScene(sport: Sport | null): string {
  if (!sport) return REELS;
  return `<div class="tape-scene" aria-hidden="true"><svg viewBox="0 0 220 80" preserveAspectRatio="xMidYMid meet">${SCENES[sport]()}</svg></div>`;
}
