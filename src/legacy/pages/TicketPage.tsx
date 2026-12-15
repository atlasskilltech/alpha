"use client";
import { initCommon } from "../common";
import { initTicket } from "../ticket";
import { useLegacy } from "../useLegacy";

/** /ticket/[token]: same markup as the original static/ticket.html. */
export default function TicketPage({ token }: { token: string }) {
  useLegacy((scope) => { initCommon(scope); initTicket(scope, token); });
  return (
    <>
      <header className="nav">
        <div className="wrap">
          <a href="/" className="logo">ALPHA <b>·</b> <small>SPORTS FEST</small></a>
          <nav className="links"><a href="/">Home</a><a href="/leaderboard">Leaderboard</a><a href="/my-events">My Events</a><a href="/sponsors">Sponsors</a></nav>
          <button className="burger" aria-label="Menu">☰</button>
        </div>
      </header>
      <main className="page"><div className="wrap">
        <div id="out"><div className="card panel">Loading your ticket…</div></div>
      </div></main>

      {/* Print-only entry pass (white, plain, always prints) */}
      <div id="printArea"></div>

      <footer><div className="wrap"><span>ALPHA · Rule the Game</span><a href="/leaderboard">Live leaderboard</a></div></footer>
    </>
  );
}
