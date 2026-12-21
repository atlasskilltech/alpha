"use client";
import { useLegacy } from "../useLegacy";
import { SiteFooter, SiteHeader } from "./SiteChrome";
import { initCommon } from "../common";
import { initIntroVideo } from "../introVideo";
import { initHeroTitle } from "../heroTitle";
import "./HomeIntroVideo.css";
import "./HomeHeroTitle.css";
import { initShelf } from "../shelf";
import { initHome } from "../home";
import { initFx } from "../fx";
import { initFx2 } from "../fx2";
import { initCountdown } from "../countdown";
import { initRadar } from "../radar";
import { media } from "@/lib/media";

/** The original static/index.html, script for script in the same order; the opening screen plays the intro video. */
export default function HomePage() {
  useLegacy((scope) => {
    initCommon(scope);
    initIntroVideo(scope);
    const renderShelf = initShelf(scope);
    initHome(scope, renderShelf);
    initHeroTitle(scope);
    initFx(scope);
    initFx2(scope);
    initCountdown(scope);
    initRadar(scope);
  });

  return (
    <>
      <div id="intro" className="intro intro-video">
        <div className="iv-bg" data-src={media("intro-alpha-v2-bg-tall.webp")} aria-hidden="true" />
        <video
          className="iv-video"
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
          disableRemotePlayback
          poster={media("intro-alpha-v2-start.webp")}
          src={media("intro-alpha-v2.mp4")}
          data-end={media("intro-alpha-v2-end.webp")}
          aria-label="ALPHA Intercollegiate Sports Fest. Rule the game."
        />
        <div className="i-foot">
          <button className="i-enter btn btn-primary" type="button">ENTER THE ARENA</button>
        </div>
      </div>
      <SiteHeader page="home" />

      <section className="hero" id="top">
        {/* plays from the start and loops (home.ts); the ALPHA letters show this same video, frame for frame (heroTitle.ts) */}
        {/* hero videos start after the page has loaded (home.ts), so they don't slow down the first screen */}
        <video id="heroVideo" muted playsInline preload="none" poster={media("hero-reel-poster.webp")} aria-hidden="true">
          <source src={media("hero-reel-v2.mp4")} type="video/mp4" media="(min-width: 769px)" />
          <source src={media("hero-reel-mobile.mp4")} type="video/mp4" />
        </video>
        <div className="wrap">
          <div className="hero-chip"><span className="dot" id="regDot" /><span id="regText">Checking registration status…</span></div>
          {/* ALPHA with the hero video playing inside its letters (heroTitle.ts, HomeHeroTitle.css) */}
          <h1 className="hero-title hero-title-video">
            <span className="sr-only">ALPHA · Intercollegiate Sports Fest at ATLAS SkillTech University, Mumbai</span>
            <b className="ht" aria-hidden="true">
              <b className="ht-fill">
                {/* a copy of the background video's current frame, drawn each frame (heroTitle.ts): one video, always in sync */}
                <canvas className="ht-video" />
                <i className="ht-tint" />
              </b>
              <b className="ht-text">ALPHA<i className="ht-base" /></b>
              <svg className="ht-svg" width="0" height="0" focusable="false">
                <defs><clipPath id="htClip"><text className="ht-clip-text">ALPHA</text></clipPath></defs>
              </svg>
            </b>
          </h1>
          <div className="hero-slogan">RULE THE GAME</div>
          <div className="cms" data-cms="hero" />
          <div className="hero-ctas">
            <a href="#events" className="btn btn-primary magnet">Explore Events</a>
            <a href="/leaderboard" className="btn btn-ghost">Live leaderboard</a>
          </div>
        </div>
        <a href="#events" className="scroll-cue">Scroll</a>
      </section>

      <section className="cd-wrap" id="countdown" hidden>
        <div className="cd-inner">
          <div className="cd-label">Fest starts in</div>
          <div className="cd5-main">
            <div className="cd5-days"><span className="cd5-big" data-u="d">00</span><span className="cd5-dl">Days<br />to go</span></div>
            <div className="cd5-side">
              <div className="cd5-line"><b data-u="h">00</b><div className="cd5-meter"><span>Hours</span><em><i data-bar="h" /></em></div></div>
              <div className="cd5-line"><b data-u="m">00</b><div className="cd5-meter"><span>Minutes</span><em><i data-bar="m" /></em></div></div>
              <div className="cd5-line"><b data-u="s">00</b><div className="cd5-meter"><span>Seconds</span><em><i data-bar="s" /></em></div></div>
            </div>
          </div>
          <div className="cd5-track">
            <div className="cd5-ends"><span>Countdown start</span><span className="cd5-date" /></div>
            <div className="cd5-lane"><i className="cd5-fill" /><i className="cd5-runner" /><i className="cd5-flag" /></div>
            <div className="cd5-pct" />
          </div>
          <div className="cd-live" hidden>IT&apos;S ON!</div>
        </div>
      </section>
      <div className="marquee" aria-hidden="true">
        <div className="marquee-track" id="marquee" />
      </div>

      <section id="events">
        <div className="wrap">
          {/* The original page leaves this box open, so the browser puts #eventsBox inside .events-head. */}
          <div className="events-head">
            <div>
              <span className="eyebrow">Events</span>
              <h2 style={{ marginTop: 12 }}>Pick your arena</h2>
              <div className="cms" data-cms="events" />
            </div>
            <div id="eventsBox" />
          </div>
        </div>
      </section>

      <section id="legacy">
        <div className="wrap">
          <span className="eyebrow">Legacy</span>
          <h2 style={{ marginTop: 12 }}>Last year&apos;s ALPHA</h2>
          <div className="cms" data-cms="legacy" />
          <div className="legacy-grid" id="gallery" />
        </div>

        <div className="wrap">
          <div className="card aftermovie">
            {/* plays on its own, muted and on loop, while it is on screen (home.ts); visitors can unmute it */}
            <video controls muted loop playsInline preload="none" poster={media("hero-poster.webp")} src={media("hero-desktop.mp4")} />
          </div>
        </div>
      </section>

      <section id="how">
        <div className="wrap">
          <div className="rd" id="radar" aria-hidden="true">
            <div className="rd-disc"><i /><i /><i /><i /><div className="rd-beam" /></div>
            <div className="rd-core">ALPHA</div>
            <div className="rd-names" />
          </div>
          <span className="eyebrow">How it works</span>
          <h2 style={{ marginTop: 12 }}>Register via your college · Confirm · Enter</h2><div className="cms" data-cms="how" />
          <div className="steps">
            <div className="card step"><div className="n">01</div><h3>Your CL or ACL registers you</h3></div>
            <div className="card step"><div className="n">02</div><h3>Get confirmed</h3></div>
            <div className="card step"><div className="n">03</div><h3>Scan &amp; enter</h3></div>
          </div>
        </div>
      </section>

      <SiteFooter />

      <canvas className="fx-canvas" aria-hidden="true" />
      <div className="cursor-glow" aria-hidden="true" />
    </>
  );
}
