"use client";
import { initCommon } from "../common";
import { initRep } from "../rep";
import { useLegacy } from "../useLegacy";

/** /rep: CL / ACL portal, same markup as the original static/rep.html. */
export default function RepPage() {
  useLegacy((scope) => { initCommon(scope); initRep(scope); });
  return (
    <>
      <header className="nav">
        <div className="wrap">
          <a href="/" className="logo">ALPHA <b>·</b> <small id="headerSub">CL / ACL PORTAL</small></a>
          <nav className="links"><a href="/">Home</a><a href="/leaderboard">Leaderboard</a><a href="/my-events">My Events</a><a href="/sponsors">Sponsors</a></nav>
          <button className="burger" aria-label="Menu">☰</button>
        </div>
      </header>

      <main className="page"><div className="wrap">

        {/* LOGIN / SIGN UP */}
        <section id="loginView" className="hidden" style={{ padding: 0 }}>
          <div style={{ maxWidth: 560, margin: "0 auto" }}>
            <div className="card panel">
              <span className="eyebrow">CL / ACL access</span>
              <h1 style={{ fontSize: "3rem", margin: "10px 0 14px" }}>Register or log in</h1>
              <div style={{ display: "flex", gap: 8, marginBottom: 18 }}>
                <button type="button" className="chip on" data-auth="login">Log in</button>
                <button type="button" className="chip" data-auth="signup">New CL / ACL sign-up</button>
              </div>

              <form id="loginForm" noValidate>
                <div className="field"><label>Your email (the one you registered with)</label><input id="lEmail" type="email" autoComplete="email" required /></div>
                <div className="field"><label>PIN (6 digits)</label><input id="lPin" inputMode="numeric" maxLength={6} autoComplete="one-time-code" required /></div>
                <div id="loginErr"></div>
                <button className="btn btn-primary" style={{ width: "100%" }} type="submit">Log in</button>
                <p className="muted" style={{ fontSize: ".88rem", marginTop: 14 }}>Forgot your PIN? <a href="#" id="forgotLink" style={{ color: "var(--cyan)" }}>Contact the fest office for a PIN</a></p>
                <div id="forgotBox" className="hidden" style={{ marginTop: 12 }}>
                  <div className="field"><label>Your email</label><input id="fEmail" type="email" /></div>
                  <button type="button" className="btn btn-ghost btn-sm" id="forgotSend">Email me a new PIN</button>
                </div>
              </form>

              <form id="signupForm" className="hidden" noValidate>
                <div className="field"><label>College name *</label><input id="sCollege" placeholder="e.g. Atlas SkillTech University" required /></div>
                <div className="field"><label>Your role *</label>
                  <div className="role-pick">
                    <button type="button" className="chip on" data-role="CL">CL</button>
                    <button type="button" className="chip" data-role="ACL">ACL</button>
                  </div>
                  <input type="hidden" id="sRole" defaultValue="CL" />
                </div>
                <div className="field"><label>Full name *</label><input id="sName" required /></div>
                <div className="field"><label>Email *</label><input id="sEmail" type="email" autoComplete="email" required /></div>
                <div className="field"><label>Phone (10 digits) *</label><input id="sPhone" inputMode="tel" required /></div>
                <div id="signupMsg"></div>
                <button className="btn btn-primary" style={{ width: "100%" }} type="submit" id="signupBtn">Register my college</button>
              </form>
            </div>
          </div>
        </section>
        {/* DASHBOARD */}
        <section id="appView" className="hidden" style={{ padding: 0 }}>
          <div className="card panel" style={{ marginBottom: 18, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
            <div>
              <div className="eyebrow">Logged in</div>
              <h2 id="collegeName" style={{ fontSize: "2.6rem", marginTop: 6 }}></h2>
              <div style={{ marginTop: 8, display: "flex", gap: 8, flexWrap: "wrap" }}><span className="pill open" id="roleBadge"></span><span className="pill" id="countBadge"></span></div>
            </div>
            <button className="btn btn-ghost btn-sm" id="logoutBtn">Log out</button>
          </div>

          <div className="adm-tabs" style={{ padding: "0 0 16px", overflowX: "auto" }}>
            <button className="chip on" data-tab="reg">Register participants</button>
            <button className="chip" data-tab="list">Our registrations</button>
          </div>

          <div id="tab-reg">
            <div className="ev-grid" id="repEvents"></div>
            <div className="card panel" id="formWrap" style={{ marginTop: 22 }} hidden></div>
          </div>

          <div id="tab-list" hidden>
            <div className="toolbar"><input id="listQ" placeholder="Search name, ref, email, event…" style={{ flex: 1 }} /></div>
            <div className="card tbl-wrap" style={{ padding: 0 }}><table className="data" style={{ minWidth: 680 }}><thead><tr>
              <th>Ref</th><th>Event</th><th>Name</th><th>Email</th><th>Team</th><th>Confirmation</th><th></th></tr></thead>
              <tbody id="listRows"></tbody></table></div>
          </div>
        </section>

      </div></main>

      <footer><div className="wrap"><span>ALPHA · Rule the Game</span><a href="/">Back to home</a></div></footer>
    </>
  );
}
