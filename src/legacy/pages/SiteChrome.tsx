/**
 * Header and footer shared by every public page, so the menu is the same everywhere.
 * On the home page Events / Legacy scroll to the section; on other pages they open the
 * home page at that section. The link of the page you are on is shown in cyan.
 */
type Page = "home" | "leaderboard" | "register" | "my-events" | "sponsors" | "prnc" | "rep" | "other";

export function SiteHeader({ page, sub = "SPORTS FEST", subId }: { page: Page; sub?: string; subId?: string }) {
  const home = page === "home" ? "" : "/";
  const cur = (p: Page) => (p === page ? { "aria-current": "page" as const } : {});
  return (
    <header className="nav">
      <div className="wrap">
        <a href="/" className="logo">ALPHA <b>·</b> <small id={subId}>{sub}</small></a>
        <nav className="links" id="links">
          <a href={`${home}#events`}>Events</a>
          <a href={`${home}#legacy`}>Legacy</a>
          <a href="/leaderboard" {...cur("leaderboard")}>Leaderboard</a>
          <a href="/register" {...cur("register")}>How to register</a>
          <a href="/my-events" {...cur("my-events")}>My Events</a>
          <a href="/sponsors" {...cur("sponsors")}>Sponsors</a>
          <a href="/prnc" className="btn btn-ghost btn-sm" {...cur("prnc")}>PRNC Registration</a>
          <a href="/rep" data-rep-nav="" className="btn btn-primary btn-sm" {...cur("rep")}>CL / ACL login</a>
        </nav>
        <button className="burger" aria-label="Menu">☰</button>
      </div>
    </header>
  );
}

/** Fest contact details shown in every footer. */
const CONTACTS = [
  { dept: "Outreach Department", people: [
    { name: "Sanskar Khopade", phone: "+91 93241 05923", email: "sanskar.khopade.bba2025@atlasskilltech.university" },
    { name: "Heer Shah", phone: "+91 91379 67886", email: "heer.h.shah.bba2026@atlasskilltech.university" },
  ] },
  { dept: "Admin Department", people: [
    { name: "Shubham Rathod", phone: "+91 86929 40056", email: "shubham.rathod.btech2025@atlasskilltech.university" },
    { name: "Meher Valvani", phone: "+91 83050 01212", email: "meher.valvani.bba2025@atlasskilltech.university" },
  ] },
];
const OFFICIAL_EMAIL = "agile@atlasuniversity.edu.in";
const INSTAGRAM = { handle: "agile.atlas", url: "https://www.instagram.com/agile.atlas" };

export function SiteFooter() {
  return (
    <footer>
      <div className="wrap f-grid">
        {CONTACTS.map((c) => (
          <div className="f-col" key={c.dept}>
            <h4>{c.dept}</h4>
            {c.people.map((p) => (
              <div className="f-person" key={p.name}>
                <b>{p.name}</b>
                <a href={`tel:${p.phone.replace(/\s/g, "")}`}>{p.phone}</a>
                <a href={`mailto:${p.email}`} className="f-mail">{p.email}</a>
              </div>
            ))}
          </div>
        ))}
        <div className="f-col">
          <h4>Official email</h4>
          <p className="f-note">For queries and communication</p>
          <a href={`mailto:${OFFICIAL_EMAIL}`} className="f-mail">{OFFICIAL_EMAIL}</a>
        </div>
        <div className="f-col">
          <h4>Follow us</h4>
          <a href={INSTAGRAM.url} target="_blank" rel="noopener noreferrer" className="f-social" aria-label="Instagram: @agile.atlas">
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
            </svg>
            @{INSTAGRAM.handle}
          </a>
        </div>
      </div>
      <div className="wrap f-bottom">
        <div><b style={{ fontFamily: "var(--display)", color: "#fff", fontSize: "1.4rem", letterSpacing: ".06em" }}>ALPHA</b> · Rule the Game</div>
        <div>Need help? <a href="/my-events">Find your tickets</a> · <a href="/leaderboard">Leaderboard</a> · <a href="/sponsors">Sponsors</a></div>
      </div>
    </footer>
  );
}
