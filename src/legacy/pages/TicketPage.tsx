"use client";
import { initCommon } from "../common";
import { initTicket } from "../ticket";
import { useLegacy } from "../useLegacy";
import { SiteFooter, SiteHeader } from "./SiteChrome";

/** /ticket/[token]: same markup as the original static/ticket.html. */
export default function TicketPage({ token }: { token: string }) {
  useLegacy((scope) => { initCommon(scope); initTicket(scope, token); });
  return (
    <>
      <SiteHeader page="other" />
      <main className="page"><div className="wrap">
        <div id="out"><div className="card panel">Loading your ticket…</div></div>
      </div></main>

      {/* Print-only entry pass (white, plain, always prints) */}
      <div id="printArea"></div>

      <SiteFooter />
    </>
  );
}
