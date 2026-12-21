"use client";
import { initCommon } from "../common";
import { initPrnc } from "../prnc";
import { useLegacy } from "../useLegacy";
import { SiteFooter, SiteHeader } from "./SiteChrome";
import "./PrncPage.css";

/**
 * /prnc: PRNC (Participant Registration Non-Contingent) portal. Each student registers on their own, gets their own
 * PRNC Code, then enters events (alone, or as captain of a team), reviews and submits. Logic in ../prnc.ts.
 */
export default function PrncPage() {
  useLegacy((scope) => { initCommon(scope); initPrnc(scope); });
  return (
    <>
      <SiteHeader page="prnc" sub="PRNC PORTAL" subId="headerSub" />

      <main className="page pr-page"><div className="wrap">

        {/* REGISTER / LOG IN */}
        <section id="prLogin" className="hidden" style={{ padding: 0 }}>
          <div className="page-head"><span className="eyebrow">PRNC Registration</span><h1>Register as an individual</h1>
            <p className="pr-full">PRNC · Participant Registration Non-Contingent</p></div>
          <div className="pr-auth">
            <div className="card panel pr-how">
              <span className="pr-chip">How it works</span>
              <ol className="pr-steps">
                <li><b>Register as PRNC</b><span>Fill in your own details, your college and your ID verification.</span></li>
                <li><b>Get your PRNC Code</b><span>Your own 4-digit code appears on screen right after you register, and is emailed to you.</span></li>
                <li><b>Choose your events</b><span>Enter Indoor / Outdoor events yourself, or as the captain of a team. Each team player gets their own PRNC Code.</span></li>
                <li><b>Review &amp; submit</b><span>Check every entry, then submit. You get a QR entry pass by email.</span></li>
              </ol>
              <p className="muted" style={{ fontSize: ".86rem", marginTop: 6 }}>Every PRNC member receives an individual PRNC Code after successful registration. Multiple members from the same college can register independently.</p>
              <p className="muted" style={{ fontSize: ".86rem", marginTop: 6 }}>CLs and ACLs are not eligible to participate in ALPHA events.</p>
            </div>

            <div className="card panel">
              <div style={{ display: "flex", gap: 8, marginBottom: 18, flexWrap: "wrap" }}>
                <button type="button" className="chip on" data-auth="signup">New PRNC registration</button>
                <button type="button" className="chip" data-auth="login">Log in</button>
              </div>

              <form id="prSignup" noValidate>
                <div className="section-title" style={{ marginTop: 0 }}>College details</div>
                <div className="field"><label htmlFor="sCollege">College name *</label><input id="sCollege" maxLength={120} placeholder="e.g. Atlas SkillTech University" required /></div>
                <div className="field"><label htmlFor="sCity">City *</label><input id="sCity" maxLength={80} placeholder="e.g. Mumbai" required /></div>
                <div className="section-title">Your details</div>
                <div className="field"><label htmlFor="sName">Full name *</label><input id="sName" maxLength={120} autoComplete="name" required /></div>
                <div className="grid2">
                  <div className="field"><label htmlFor="sEmail">Email *</label><input id="sEmail" type="email" maxLength={160} autoComplete="email" required /></div>
                  <div className="field"><label htmlFor="sPhone">Phone (10 digits) *</label><input id="sPhone" inputMode="tel" maxLength={20} autoComplete="tel" required /></div>
                </div>
                <div id="sIdv"></div>
                <div id="signupErr"></div>
                <button className="btn btn-primary" style={{ width: "100%" }} type="submit" id="signupBtn">Register &amp; get my PRNC Code</button>
                <p className="muted" style={{ fontSize: ".84rem", marginTop: 12 }}>Every PRNC member receives an individual PRNC Code after successful registration. Multiple members from the same college can register independently.</p>
              </form>

              <form id="prLoginForm" className="hidden" noValidate>
                <div className="field"><label htmlFor="lEmail">Email (the one you registered with)</label><input id="lEmail" type="email" autoComplete="email" required /></div>
                <div className="field"><label htmlFor="lCode">PRNC Code</label><input id="lCode" placeholder="4 digits, e.g. 4721" inputMode="numeric" maxLength={4} autoComplete="off" spellCheck={false} required /></div>
                <div id="loginErr"></div>
                <button className="btn btn-primary" style={{ width: "100%" }} type="submit">Log in</button>
                <p className="muted" style={{ fontSize: ".88rem", marginTop: 14 }}><a href="#" id="forgotLink" style={{ color: "var(--cyan)" }}>Forgot your code?</a></p>
                <div id="forgotBox" className="hidden" style={{ marginTop: 10 }}>
                  <div className="field"><label htmlFor="fEmail">Your PRNC email</label><input id="fEmail" type="email" /></div>
                  <button type="button" className="btn btn-ghost btn-sm" id="forgotSend">Email me my PRNC Code</button>
                </div>
              </form>
            </div>
          </div>
        </section>

        {/* THE CODE, right after registering */}
        <section id="prCodeView" className="hidden" style={{ padding: 0 }}>
          <div className="card panel pr-code-card">
            <div className="pr-tick">✓</div>
            <span className="eyebrow">Registration successful</span>
            <h2 id="cvCollege"></h2>
            <p className="muted">Your PRNC Code</p>
            <div className="pr-code" id="cvCode"></div>
            <button type="button" className="btn btn-ghost btn-sm" id="cvCopy">Copy code</button>
            <p className="muted" id="cvMsg" style={{ margin: "16px auto 0", maxWidth: 460 }}></p>
            <p className="muted" style={{ fontSize: ".86rem", margin: "6px auto 22px", maxWidth: 460 }}>This code is yours alone. Keep it safe: you log in with your email and this code.</p>
            <button type="button" className="btn btn-primary" id="cvGo">Continue to event registration</button>
          </div>
        </section>

        {/* PORTAL */}
        <section id="prApp" className="hidden" style={{ padding: 0 }}>
          <div className="card panel pr-head">
            <div>
              <div className="eyebrow">PRNC · Logged in</div>
              <h2 id="apCollege"></h2>
              <div className="pr-who"><span id="apName"></span> · <span className="ref" id="apCode"></span></div>
            </div>
            <div className="pr-head-side">
              <div className="pr-mini"><b id="apEvents">0</b><span>Events</span></div>
              <div className="pr-mini"><b id="apPeople">0</b><span>Players</span></div>
              <div className="pr-mini"><b id="apDrafts">0</b><span>In review</span></div>
              <button className="btn btn-ghost btn-sm" id="logoutBtn">Log out</button>
            </div>
          </div>

          <div className="pr-tabs" role="tablist">
            <button className="chip on" data-step="events" role="tab">1 · Choose events</button>
            <button className="chip" data-step="review" role="tab">2 · Review &amp; submit <span className="pr-count" id="reviewCount">0</span></button>
            <button className="chip" data-step="list" role="tab">My registrations</button>
          </div>

          <div id="stEvents">
            <div className="pr-filter">
              <button className="chip on" data-grp="">All</button>
              <button className="chip" data-grp="Indoor">Indoor</button>
              <button className="chip" data-grp="Outdoor">Outdoor</button>
            </div>
            <div className="ev-grid" id="prEvents"></div>
            <div className="card panel" id="prForm" style={{ marginTop: 22 }} hidden></div>
          </div>

          <div id="stReview" hidden>
            <div className="card panel" style={{ marginBottom: 16 }}>
              <h3 className="pr-h3">Review your entries</h3>
              <p className="muted" style={{ fontSize: ".92rem", marginTop: 6 }}>Check every entry and your team players&apos; details. You can change or remove an entry here. Nothing is registered until you press <b style={{ color: "#fff" }}>Final submit</b>.</p>
            </div>
            <div id="prDrafts"></div>
            <div className="card panel pr-submit" id="prSubmitBox">
              <div className="pr-sum" id="prSum"></div>
              <label className="pr-confirm"><input type="checkbox" id="prConfirm" /> I have checked all event registrations and participant details.</label>
              <div id="submitErr"></div>
              <button className="btn btn-primary" id="submitBtn" type="button">Final submit</button>
            </div>
          </div>

          <div id="stList" hidden>
            <div id="prDone"></div>
            <div className="toolbar"><input id="listQ" placeholder="Search name, ref, email, event, team…" style={{ flex: 1 }} /></div>
            <div id="prRegs"></div>
          </div>
        </section>

      </div></main>

      <SiteFooter />
    </>
  );
}
