"use client";
import { initCommon } from "../common";
import { initLeaderboard } from "../leaderboard";
import { useLegacy } from "../useLegacy";

/** /leaderboard: same markup as the original static/leaderboard.html. */
export default function LeaderboardPage() {
  useLegacy((scope) => { initCommon(scope); initLeaderboard(scope); });
  return (
    <>
      <header className="nav">
        <div className="wrap">
          <a href="/" className="logo">ALPHA <b>·</b> <small>SPORTS FEST</small></a>
          <nav className="links"><a href="/">Home</a><a href="/leaderboard">Leaderboard</a><a href="/my-events">My Events</a><a href="/sponsors">Sponsors</a><a href="/register" className="btn btn-primary btn-sm">Register</a></nav>
          <button className="burger" aria-label="Menu">☰</button>
        </div>
      </header>
      <main className="page"><div className="wrap">
        <div className="page-head">
          <span className="eyebrow">Live scores</span>
          <h1>Leaderboard</h1>
        </div>
        <div className="live-bar">
          <div className="tabs" id="tabs"></div>
          <span className="pill live" style={{ display: "none" }} id="liveBadge">● Live</span>
        </div>
        <div className="card search-me" style={{ padding: 18, flexDirection: "column", alignItems: "stretch" }}>
          <div className="muted" style={{ fontSize: ".9rem" }}>Find your position. Enter your reference ID, e.g. ALP-K7Q2XM</div>
          <div className="search-me" style={{ margin: 0 }}>
            <input id="refInput" placeholder="ALP-XXXXXX" maxLength={10} autoComplete="off" style={{ textTransform: "uppercase" }} />
            <button className="btn btn-primary" id="refBtn">Check my position</button>
          </div>
          <div id="me"></div>
        </div>
        <div className="card tbl-wrap" id="board"><div style={{ padding: 30 }}>Loading standings…</div></div>
      </div></main>
      <footer><div className="wrap"><span>ALPHA · Rule the Game</span><a href="/leaderboard">Live leaderboard</a></div></footer>
    </>
  );
}
