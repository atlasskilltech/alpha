"use client";
import { initCommon } from "../common";
import { useLegacy } from "../useLegacy";

/** /register: same markup as the original static/register.html. */
export default function RegisterPage() {
  useLegacy((scope) => { initCommon(scope); });
  return (
    <>
      <header className="nav">
        <div className="wrap">
          <a href="/" className="logo">ALPHA <b>·</b> <small>SPORTS FEST</small></a>
          <nav className="links"><a href="/">Home</a><a href="/leaderboard">Leaderboard</a><a href="/my-events">My Events</a><a href="/sponsors">Sponsors</a><a href="/rep" data-rep-nav="" className="btn btn-primary btn-sm">CL / ACL login</a></nav>
          <button className="burger" aria-label="Menu">☰</button>
        </div>
      </header>
      <main className="page"><div className="wrap">
        <div className="page-head"><span className="eyebrow">How registration works</span><h1>Register through your college</h1>
        </div>
        <div className="steps" style={{ marginTop: 0 }}>
          <div className="card step"><div className="n">01</div><h3>CL / ACL registers you</h3><p>Your CL or ACL adds you, or your team, to the events your college is taking part in.</p></div>
          <div className="card step"><div className="n">02</div><h3>Get your confirmation</h3><p>You receive a confirmation by email or WhatsApp with your reference ID and a link to your QR ticket.</p></div>
          <div className="card step"><div className="n">03</div><h3>Show your QR at the gate</h3><p>On event day, show the QR code from your ticket. Organisers scan it to check you in.</p></div>
        </div>
        <div className="card panel" style={{ marginTop: 26, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
          <div><h3>Already a CL or ACL?</h3><p className="muted">Log in with your email and PIN.</p></div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}><a className="btn btn-primary" href="/rep">CL / ACL login</a><a className="btn btn-ghost" href="/my-events">Find my ticket</a></div>
        </div>
      </div></main>
      <footer><div className="wrap"><span>ALPHA · Rule the Game</span><a href="/">Back to home</a></div></footer>
    </>
  );
}
