"use client";
import { initCommon } from "../common";
import { initMyEvents } from "../myEvents";
import { useLegacy } from "../useLegacy";
import { SiteFooter, SiteHeader } from "./SiteChrome";

/** /my-events: same markup as the original static/my-tickets.html. */
export default function MyEventsPage() {
  useLegacy((scope) => { initCommon(scope); initMyEvents(scope); });
  return (
    <>
      <SiteHeader page="my-events" />
      <main className="page"><div className="wrap">

        {/* CL / ACL: their college's events, shown straight away after login */}
        <section id="repTickets" hidden style={{ marginBottom: 34 }}>
          <div className="page-head"><span className="eyebrow">Your college</span><h1 id="repTitle">My Events</h1></div>
          <div className="card panel" style={{ maxWidth: 860 }}>
            <div id="repList"></div>
            <a className="btn btn-ghost btn-sm" href="/rep" style={{ marginTop: 14 }}>Go to registration</a>
          </div>
        </section>

        {/* Participants: enter your email to see the events of your college */}
        <div className="page-head"><span className="eyebrow">Participants</span><h1>My Events</h1></div>
        <div className="card panel" style={{ maxWidth: 760 }}>
          <form id="f" className="search-me" style={{ margin: 0 }}>
            <input type="email" id="email" placeholder="you@college.edu" required autoComplete="email" />
            <button className="btn btn-primary" type="submit" id="sendBtn">Show my events</button>
          </form>
          <div id="msg" style={{ marginTop: 18 }}></div>
          <div id="results" style={{ marginTop: 18 }}></div>
        </div>
      </div></main>
      <SiteFooter />
    </>
  );
}
