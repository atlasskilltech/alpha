"use client";
import { initCommon } from "../common";
import { initLeaderboard } from "../leaderboard";
import { useLegacy } from "../useLegacy";
import { SiteFooter, SiteHeader } from "./SiteChrome";

/** /leaderboard: same markup as the original static/leaderboard.html. */
export default function LeaderboardPage() {
  useLegacy((scope) => { initCommon(scope); initLeaderboard(scope); });
  return (
    <>
      <SiteHeader page="leaderboard" />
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
      <SiteFooter />
    </>
  );
}
