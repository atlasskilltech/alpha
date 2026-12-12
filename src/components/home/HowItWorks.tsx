"use client";
import { useEffect, useState } from "react";
import type { AlphaEvent, Paragraph } from "@/lib/types";
import { Paragraphs, Reveal, Scramble, Spotlight } from "./fx";

const STEPS = [
  { n: "01", t: "CL & ACL sign up", d: "Each college's Captain Lead and Assistant Captain Lead sign up with the same college name." },
  { n: "02", t: "Get the college PIN", d: "The fest office issues one PIN per college. CL and ACL log in with their own email and that PIN." },
  { n: "03", t: "Register your squad", d: "Add participants and teams for every open event. Both CL and ACL see the same list." },
  { n: "04", t: "QR entry pass", d: "Every registration gets a QR pass by email, WhatsApp, download or print." },
  { n: "05", t: "Scan at the gate", d: "Organisers scan the QR on event day. Green means you're in." },
  { n: "06", t: "Climb the board", d: "Scores go live on the leaderboard. Find your rank with your Ref ID." },
];

/** 3D orbit of the event names around ALPHA. The ring grows with the number of events. */
function Orbit({ names }: { names: string[] }) {
  const n = Math.max(names.length, 1);
  const wanted = Math.max(240, n * 26);
  const [radius, setRadius] = useState(wanted);
  const [tilt, setTilt] = useState(16); // phones look at the ring more from above, so names spread out vertically
  useEffect(() => {
    const f = () => {
      setRadius(Math.min(wanted, Math.max(130, (window.innerWidth - 40) / 2)));
      setTilt(window.innerWidth < 640 ? 34 : 16);
    };
    f();
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, [wanted]);
  return (
    <div className="relative -mx-4 grid h-[20rem] place-items-center overflow-hidden sm:mx-0 sm:h-[30rem]" aria-hidden>
      <div className="absolute size-72 animate-glow rounded-full bg-blue/30" />
      <div className="absolute left-1/2 top-1/2 h-28 w-[min(92vw,48rem)] -translate-x-1/2 -translate-y-1/2 rounded-[50%] border border-sky/15 [transform:rotateX(74deg)]" />
      <div className="grid place-items-center [perspective:1000px]">
        {/* tilt: the ring is seen slightly from above; ALPHA sits inside the same 3D scene so names pass behind it */}
        <div className="relative grid place-items-center [transform-style:preserve-3d]" style={{ transform: `rotateX(${-tilt}deg)` }}>
          <span className="relative bg-[linear-gradient(100deg,#6f7f9f,#fff,#9fb4d9,#fff,#6f7f9f)] bg-[length:200%_100%] bg-clip-text font-metal text-6xl text-transparent motion-safe:animate-chrome sm:text-8xl" style={{ transform: `rotateX(${tilt}deg)` }}>
            ALPHA
          </span>
          <div className="absolute left-1/2 top-1/2 [transform-style:preserve-3d] motion-safe:animate-orbit">
            {names.map((name, i) => {
              const a = (360 / n) * i;
              return (
                <div key={name + i} className="absolute left-0 top-0 [transform-style:preserve-3d]" style={{ transform: `rotateY(${a}deg) translateZ(${radius}px) rotateY(${-a}deg)` }}>
                  {/* counter-spin so every name always faces the viewer */}
                  <div className="[transform-style:preserve-3d] motion-safe:animate-orbit-counter">
                    <span className="block -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border border-sky/30 bg-ink/80 px-2.5 py-0.5 font-display text-xs uppercase tracking-wider text-white shadow-[0_0_20px_-6px_rgba(90,209,255,0.8)] sm:px-4 sm:py-1.5 sm:text-xl" style={{ transform: `rotateX(${tilt}deg)` }}>
                      {name}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export function HowItWorks({ events, paragraphs }: { events: AlphaEvent[]; paragraphs?: Paragraph[] }) {
  return (
    <section id="how" className="relative scroll-mt-20 py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div>
          <div className="max-w-3xl">
            <p className="mb-3 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.3em] text-sky"><span className="h-px w-8 bg-sky" /> How it works</p>
            <h2 className="font-display text-5xl uppercase leading-[0.9] text-white sm:text-7xl"><Scramble text="FROM SIGN-UP TO PODIUM" /></h2>
            <Paragraphs items={paragraphs} className="mt-4 max-w-xl text-mute" />
          </div>
          <Orbit names={events.filter((e) => !e.is_clmeet).map((e) => e.name)} />
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {STEPS.map((s, i) => (
            <Reveal key={s.n} delay={i * 70}>
              <Spotlight className="h-full p-6">
                <span className="font-mono text-sm font-bold text-sky">{s.n}</span>
                <h3 className="mt-3 font-display text-2xl uppercase tracking-wide text-white">{s.t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-mute">{s.d}</p>
              </Spotlight>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
