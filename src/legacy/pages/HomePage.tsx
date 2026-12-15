"use client";
import { useLegacy } from "../useLegacy";
import { initCommon } from "../common";
import { initIntroVideo } from "../introVideo";
import { initHeroTitle } from "../heroTitle";
import "./HomeIntroVideo.css";
import "./HomeHeroTitle.css";
import { initCursor } from "../cursor";
import { initShelf } from "../shelf";
import { initHome } from "../home";
import { initFx } from "../fx";
import { initFx2 } from "../fx2";
import { initCountdown } from "../countdown";
import { media } from "@/lib/media";

const FACES = (
  <>
    <i className="face" />
    <i className="face" />
    <i className="face" />
    <i className="face" />
  </>
);

/** The original static/index.html, script for script in the same order; the opening screen plays the intro video. */
export default function HomePage() {
  useLegacy((scope) => {
    initCommon(scope);
    initIntroVideo(scope);
    initCursor(scope);
    const renderShelf = initShelf(scope);
    initHome(scope, renderShelf);
    initHeroTitle(scope);
    initFx(scope);
    initFx2(scope);
    initCountdown(scope);
  });

  return (
    <>
      <div id="intro" className="intro intro-video">
        <div className="iv-bg" data-src={media("intro-alpha-bg-tall.jpg")} aria-hidden="true" />
        <video
          className="iv-video"
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
          disableRemotePlayback
          poster={media("intro-alpha-start.jpg")}
          src={media("intro-alpha.mp4")}
          data-end={media("intro-alpha-end.jpg")}
          aria-label="ALPHA Intercollegiate Sports Fest. Rule the game."
        />
        <div className="i-foot">
          <button className="i-enter btn btn-primary" type="button">ENTER THE ARENA</button>
        </div>
      </div>
      <header className="nav">
        <div className="wrap">
          <a href="/" className="logo">ALPHA <b>·</b> <small>SPORTS FEST</small></a>
          <nav className="links" id="links">
            <a href="#events">Events</a>
            <a href="#clmeet">CL Meet</a>
            <a href="#legacy">Legacy</a>
            <a href="/leaderboard">Leaderboard</a>
            <a href="/register">How to register</a>
            <a href="/my-events">My Events</a>
            <a href="/rep" data-rep-nav="" className="btn btn-primary btn-sm">CL / ACL login</a>
          </nav>
          <button className="burger" aria-label="Menu">☰</button>
        </div>
      </header>

      <section className="hero" id="top">
        {/* starts at 18s (#t=18) and always loops back to 18s (home.ts) */}
        <video id="heroVideo" autoPlay muted playsInline preload="auto" poster={media("hero-poster.jpg")} aria-hidden="true">
          <source src={media("hero-desktop.mp4") + "#t=18"} type="video/mp4" media="(min-width: 769px)" />
          <source src={media("hero-mobile.mp4") + "#t=18"} type="video/mp4" />
        </video>
        <div className="wrap">
          <div className="hero-chip"><span className="dot" id="regDot" /><span id="regText">Checking registration status…</span></div>
          {/* ALPHA with the hero video playing inside its letters (heroTitle.ts, HomeHeroTitle.css) */}
          <h1 className="hero-title hero-title-video" aria-label="Alpha">
            <b className="ht" aria-hidden="true">
              <b className="ht-fill">
                <video className="ht-video" autoPlay muted playsInline preload="auto" tabIndex={-1}>
                  <source src={media("hero-desktop.mp4") + "#t=18"} type="video/mp4" media="(min-width: 769px)" />
                  <source src={media("hero-mobile.mp4") + "#t=18"} type="video/mp4" />
                </video>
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
          <div className="cd-units">
            <div className="cd-unit cube-unit"><div className="cube-scene"><div className="cube" data-u="d">{FACES}</div></div><small>DAYS</small></div>
            <div className="cd-unit cube-unit"><div className="cube-scene"><div className="cube" data-u="h">{FACES}</div></div><small>HOURS</small></div>
            <div className="cd-unit cube-unit"><div className="cube-scene"><div className="cube" data-u="m">{FACES}</div></div><small>MINUTES</small></div>
            <div className="cd-unit cube-unit"><div className="cube-scene"><div className="cube" data-u="s">{FACES}</div></div><small>SECONDS</small></div>
          </div>
          <div className="cd-bar"><div className="cd-fill" /></div>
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

      <section id="clmeet">
        <div className="wrap">
          <span className="eyebrow">Pre-Fest</span>
          <div className="card clm" style={{ marginTop: 14 }}>
            <div className="clm-body">
              <h2>CL Meet</h2>
              <div className="cms" data-cms="clmeet" />
              <div className="clm-roles">
                <div className="role tilt-box"><b>1 CL</b><span>One CL per college</span></div>
                <div className="role tilt-box"><b>1 ACL</b><span>One ACL per college</span></div>
              </div>
              <div id="clmBtnWrap"><span className="pill soon">Coming Soon</span></div>
            </div>
            <div className="clm-art" aria-hidden="true"><span className="pulse" /><span className="pulse" /><span className="ring r1" /><span className="ring r2" /><span className="ring r3" /></div>
          </div>
        </div>
      </section>

      <section id="legacy">
        <div className="wrap">
          <span className="eyebrow">Legacy</span>
          <h2 style={{ marginTop: 12 }}>Last year&apos;s ALPHA</h2>
          <div className="cms" data-cms="legacy" />
          <div className="legacy-grid" id="gallery" />
          <div className="legacy-stats">
            <div className="card stat"><b>Squads</b><span>Teams from across campuses</span></div>
            <div className="card stat"><b>Crowds</b><span>Packed stands and loud support</span></div>
            <div className="card stat"><b>Carnival</b><span>Games and the ALPHA booth</span></div>
          </div>
        </div>

        <div className="wrap">
          <div className="card aftermovie">
            <video controls playsInline preload="metadata" poster={media("hero-poster.jpg")} src={media("hero-desktop.mp4")} />
          </div>
        </div>
      </section>

      <section id="how">
        <div className="wrap">
          <div className="orbit-wrap" aria-hidden="true">
            <div className="orbit" id="orbit" />
            <div className="orbit-core">ALPHA</div>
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

      <footer>
        <div className="wrap">
          <div><b style={{ fontFamily: "var(--display)", color: "#fff", fontSize: "1.4rem", letterSpacing: ".06em" }}>ALPHA</b> · Rule the Game</div>
          <div>Need help? <a href="/my-events">Find your tickets</a> · <a href="/leaderboard">Leaderboard</a></div>
        </div>
      </footer>

      <canvas className="fx-canvas" aria-hidden="true" />
      <div className="cursor-glow" aria-hidden="true" />
    </>
  );
}
