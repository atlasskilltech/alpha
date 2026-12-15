"use client";
import { initCommon } from "../common";
import { initSponsors } from "../sponsors";
import { useLegacy } from "../useLegacy";
import "./SponsorsPage.css";

/** /sponsors: sponsorship enquiry form, saved for the admin Sponsors tab. */
export default function SponsorsPage() {
  useLegacy((scope) => { initCommon(scope); initSponsors(scope); });
  return (
    <>
      <header className="nav">
        <div className="wrap">
          <a href="/" className="logo">ALPHA <b>·</b> <small>SPORTS FEST</small></a>
          <nav className="links"><a href="/">Home</a><a href="/leaderboard">Leaderboard</a><a href="/my-events">My Events</a><a href="/sponsors" aria-current="page">Sponsors</a><a href="/rep" data-rep-nav="" className="btn btn-primary btn-sm">CL / ACL login</a></nav>
          <button className="burger" aria-label="Menu">☰</button>
        </div>
      </header>
      <main className="page sp-page"><div className="wrap">
        <div className="page-head"><span className="eyebrow">Sponsorships</span><h1>Partner with ALPHA</h1></div>

        <div className="sp-grid">
          <div className="sp-side">
            <div className="card panel sp-intro">
              <span className="sp-chip">Sponsorship enquiries</span>
              <h3>Be a part of something extraordinary</h3>
              <p className="muted">ALPHA brings together colleges, teams and crowds for days of sport. Partner with us through a
                monetary, barter or dual sponsorship, and tell us what you have in mind.</p>
              <ul className="sp-types">
                <li><b>Monetary</b><span>Support the fest with funding</span></li>
                <li><b>Barter</b><span>Products, services or kind in exchange for visibility</span></li>
                <li><b>Dual</b><span>A mix of funding and products or services</span></li>
              </ul>
            </div>

            <div className="card panel sp-contact">
              <span className="eyebrow">Contact person</span>
              <div className="sp-person">
                <div className="sp-avatar" aria-hidden="true">HS</div>
                <div>
                  <h3>Hansika Shastri</h3>
                  <p className="sp-role">Vice President (Marketing &amp; Sponsorship)</p>
                </div>
              </div>
              <a className="btn btn-ghost sp-call" href="tel:+917710927479">
                <span aria-hidden="true">📞</span> 77109 27479
              </a>
            </div>
          </div>

          <div className="card panel sp-form-card">
            <form id="sponsorForm" noValidate>
              <div className="grid2">
                <div className="field"><label htmlFor="spName">Full name *</label><input id="spName" name="name" autoComplete="name" required maxLength={120} /></div>
                <div className="field"><label htmlFor="spEmail">Email address *</label><input id="spEmail" name="email" type="email" autoComplete="email" required maxLength={160} /></div>
              </div>
              <div className="grid2">
                <div className="field"><label htmlFor="spPhone">Phone number *</label><input id="spPhone" name="phone" type="tel" inputMode="tel" autoComplete="tel" required maxLength={20} placeholder="10-digit mobile number" /></div>
                <div className="field"><label htmlFor="spCompany">Company name *</label><input id="spCompany" name="company" autoComplete="organization" required maxLength={160} /></div>
              </div>
              <div className="field"><label htmlFor="spType">Type of sponsorship *</label>
                <select id="spType" name="sponsor_type" required defaultValue="">
                  <option value="" disabled>Select an option</option>
                  <option value="monetary">Monetary</option>
                  <option value="barter">Barter</option>
                  <option value="dual">Dual</option>
                </select>
              </div>
              <div className="field"><label htmlFor="spMessage">Message *</label>
                <textarea id="spMessage" name="message" rows={6} required maxLength={3000} placeholder="Your proposal, requirements or anything else about the sponsorship" />
              </div>
              {/* hidden from people; bots that fill it are ignored */}
              <div className="sp-hp" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
              <div id="spErr" role="alert" />
              <button className="btn btn-primary sp-send" type="submit" id="spSend">Send message</button>
            </form>
            <div id="spDone" className="sp-done" hidden>
              <div className="sp-tick" aria-hidden="true">✓</div>
              <h3>Thank you!</h3>
              <p className="muted" id="spDoneText">Your enquiry has been sent. Our sponsorship team will get in touch with you soon.</p>
              <button className="btn btn-ghost btn-sm" type="button" id="spAgain">Send another enquiry</button>
            </div>
          </div>
        </div>
      </div></main>
      <footer><div className="wrap"><span>ALPHA · Rule the Game</span><a href="/">Back to home</a></div></footer>
    </>
  );
}
