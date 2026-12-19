import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const anton = () => readFile(join(process.cwd(), "node_modules/@fontsource/anton/files/anton-latin-400-normal.woff"));

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default async function AppleIcon() {
  const display = await anton();
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center",
        background: "radial-gradient(circle at 75% 20%, #2f7bff, #03050a 70%)", color: "#fff", fontSize: 128, fontFamily: "Anton" }}>
        A<span style={{ color: "#38e1ff" }}>.</span>
      </div>
    ),
    { ...size, fonts: [{ name: "Anton", data: display, style: "normal", weight: 400 }] },
  );
}
