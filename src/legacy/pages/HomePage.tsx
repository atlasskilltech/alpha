"use client";
import { useLegacy } from "../useLegacy";
import { initCommon } from "../common";
import { initIntro } from "../intro";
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

/** The original static/index.html, script for script in the same order. */
export default function HomePage() {
  useLegacy((scope) => {
    initCommon(scope);
    initIntro(scope);
    initCursor(scope);
    const renderShelf = initShelf(scope);
    initHome(scope, renderShelf);
    initFx(scope);
    initFx2(scope);
    initCountdown(scope);
  });

  return (
    <>
      <div id="intro" className="intro">
        <canvas className="i-fx" aria-hidden="true" />
        <div className="i-ball" aria-hidden="true">
          <svg viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="46" fill="#eaf4ff" stroke="#7fd8ff" strokeWidth="2" />
            <polygon points="50,33 64,43 59,60 41,60 36,43" fill="#0a1634" />
            <path d="M50 33 V8 M64 43 L88 34 M59 60 L74 84 M41 60 L26 84 M36 43 L12 34" stroke="#0a1634" strokeWidth="3" fill="none" />
          </svg>
        </div>
        <div className="i-center">
          <div className="i-word" id="iWord"><span>A</span><span>L</span><span>P</span><span>H</span><span>A</span></div>
        </div>
        <svg className="i-arc" id="iArc" aria-hidden="false" role="img" aria-label="Rule the game">
          <defs><path id="iPath" d="" /></defs>
          <text className="i-arc-text"><textPath href="#iPath" startOffset="50%" textAnchor="middle">RULE THE GAME</textPath></text>
        </svg>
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
        <video id="heroVideo" autoPlay muted loop playsInline preload="auto" poster={media("hero-poster.jpg")} aria-hidden="true">
          <source src={media("hero-desktop.mp4")} type="video/mp4" media="(min-width: 769px)" />
          <source src={media("hero-mobile.mp4")} type="video/mp4" />
        </video>
        <div className="wrap">
          <div className="hero-chip"><span className="dot" id="regDot" /><span id="regText">Checking registration status…</span></div>
          <h1 className="hero-title">Al<span>pha</span></h1>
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
