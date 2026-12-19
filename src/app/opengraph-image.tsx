import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const anton = () => readFile(join(process.cwd(), "node_modules/@fontsource/anton/files/anton-latin-400-normal.woff"));

// The picture shown when the site is shared on WhatsApp, Instagram, LinkedIn, X… (1200×630, made at build time)
export const alt = "ALPHA · Intercollegiate Sports Fest · ATLAS SkillTech University, Mumbai";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const SPORTS = ["Football", "Turf Cricket", "Padel", "Pickleball", "Table Tennis", "BGMI", "Valorant", "FIFA", "F1 Sim"];

export default async function Image() {
  const display = await anton();
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px 72px",
        color: "#eaf2ff", fontFamily: "sans-serif",
        background: "radial-gradient(circle at 85% 15%, rgba(47,123,255,.55), transparent 45%), radial-gradient(circle at 10% 100%, rgba(56,225,255,.28), transparent 45%), #03050a" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 26, letterSpacing: 8, color: "#38e1ff", textTransform: "uppercase" }}>
          <div style={{ width: 56, height: 4, background: "#38e1ff" }} />
          Intercollegiate Sports Fest
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 230, fontFamily: "Anton", letterSpacing: 4, lineHeight: 1.2, display: "flex" }}>
            ALPHA<span style={{ color: "#38e1ff" }}>.</span>
          </div>
          <div style={{ fontSize: 50, fontFamily: "Anton", letterSpacing: 16, marginTop: 4, color: "#ffffff" }}>RULE THE GAME</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            {SPORTS.map((s) => (
              <div key={s} style={{ fontSize: 22, padding: "8px 18px", borderRadius: 999, border: "2px solid rgba(56,225,255,.45)", color: "#cfe9ff" }}>{s}</div>
            ))}
          </div>
          <div style={{ fontSize: 30, color: "#8c9ab6" }}>ATLAS SkillTech University, Mumbai · alpha.atlasskilltech.app</div>
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "Anton", data: display, style: "normal", weight: 400 }] },
  );
}
