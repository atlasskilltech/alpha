"use client";
import { initCommon } from "../common";
import { useLegacy } from "../useLegacy";
import { SiteFooter, SiteHeader } from "./SiteChrome";

/** 404 page in the same style as the other inner pages. */
export default function NotFoundPage() {
  useLegacy((scope) => { initCommon(scope); });
  return (
    <>
      <SiteHeader page="other" />
      <main className="page"><div className="wrap">
        <div className="page-head"><span className="eyebrow">404</span><h1>Page not found</h1></div>
        <div className="card panel" style={{ maxWidth: 760 }}>
          <h3>This page does not exist</h3>
          <p className="muted" style={{ margin: "10px 0 20px" }}>The link may be wrong or the page has moved.</p>
          <a className="btn btn-primary" href="/">Back to home</a>
        </div>
      </div></main>
      <SiteFooter />
    </>
  );
}
