"use client";
import { useEffect, useState } from "react";
import { Footer } from "@/components/site/Footer";
import { Navbar } from "@/components/site/Navbar";
import { api } from "@/lib/api";
import type { AlphaEvent, ContentMap } from "@/lib/types";
import { Bookshelf } from "./Bookshelf";
import { ClMeet } from "./ClMeet";
import { Countdown } from "./Countdown";
import { Hero } from "./Hero";
import { HowItWorks } from "./HowItWorks";
import { Intro } from "./Intro";
import { Legacy } from "./Legacy";
import { Marquee } from "./Marquee";

export function HomeClient() {
  const [events, setEvents] = useState<AlphaEvent[]>([]);
  const [content, setContent] = useState<ContentMap>({});
  // The intro plays on every fresh load of the first page, but not when jumping to a section (/#events).
  const [intro, setIntro] = useState<boolean | null>(null);

  useEffect(() => {
    setIntro(!window.location.hash);
    api.events().then(setEvents).catch(() => {});
    api.content().then(setContent).catch(() => {});
  }, []);

  return (
    <>
      {intro && <Intro onEnter={() => setIntro(false)} />}
      {intro === null && <div className="fixed inset-0 z-[100] bg-ink" aria-hidden />}
      <Navbar transparent />
      <main className="flex-1">
        <Hero paragraphs={content.hero} />
        <Countdown />
        <Marquee events={events.filter((e) => !e.is_clmeet)} />
        <Bookshelf events={events} paragraphs={content.events} />
        <ClMeet ev={events.find((e) => e.is_clmeet)} paragraphs={content.clmeet} />
        <Legacy paragraphs={content.legacy} />
        <HowItWorks events={events} paragraphs={content.how} />
      </main>
      <Footer />
    </>
  );
}
