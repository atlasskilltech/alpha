"use client";
import { initCommon } from "../common";
import { useLegacy } from "../useLegacy";
import { SiteFooter, SiteHeader } from "./SiteChrome";

/** /register: same markup as the original static/register.html. */
export default function RegisterPage() {
  useLegacy((scope) => { initCommon(scope); });
  return (
    <>
      <SiteHeader page="register" />
      <main className="page"><div className="wrap">
        <div className="page-head"><span className="eyebrow">How registration works</span><h1>Register through your college</h1>
        </div>
        <div className="steps" style={{ marginTop: 0 }}>
          <div className="card step"><div className="n">01</div><h3>CL / ACL registers you</h3><p>Your CL or ACL adds you, or your team, to the events your college is taking part in.</p></div>
          <div className="card step"><div className="n">02</div><h3>Get your confirmation</h3><p>You receive a confirmation by email with your reference ID and a link to your QR ticket.</p></div>
          <div className="card step"><div className="n">03</div><h3>Show your QR at the gate</h3><p>On event day, show the QR code from your ticket. Organisers scan it to check you in.</p></div>
        </div>
        <div className="card panel" style={{ marginTop: 26, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
          <div><h3>Already a CL or ACL?</h3><p className="muted">Log in with your email and PIN.</p></div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}><a className="btn btn-primary" href="/rep">CL / ACL login</a><a className="btn btn-ghost" href="/my-events">Find my ticket</a></div>
        </div>
        <div className="card panel" style={{ marginTop: 16, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
          <div><h3>PRNC registration</h3><p className="muted">Participant Registration Non-Contingent: register your college as PRNC, get your PRNC Code, then add, review and submit your participants.</p></div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}><a className="btn btn-primary" href="/prnc">PRNC Registration</a></div>
        </div>
      </div></main>
      <SiteFooter />
    </>
  );
}
