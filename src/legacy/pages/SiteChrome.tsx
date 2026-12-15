/**
 * Header and footer shared by every public page, so the menu is the same everywhere.
 * On the home page Events / Legacy scroll to the section; on other pages they open the
 * home page at that section. The link of the page you are on is shown in cyan.
 */
type Page = "home" | "leaderboard" | "register" | "my-events" | "sponsors" | "rep" | "other";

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
          <a href="/rep" data-rep-nav="" className="btn btn-primary btn-sm" {...cur("rep")}>CL / ACL login</a>
        </nav>
        <button className="burger" aria-label="Menu">☰</button>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer>
      <div className="wrap">
        <div><b style={{ fontFamily: "var(--display)", color: "#fff", fontSize: "1.4rem", letterSpacing: ".06em" }}>ALPHA</b> · Rule the Game</div>
        <div>Need help? <a href="/my-events">Find your tickets</a> · <a href="/leaderboard">Leaderboard</a> · <a href="/sponsors">Sponsors</a></div>
      </div>
    </footer>
  );
}
