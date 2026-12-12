import Link from "next/link";
import { Logo } from "./Logo";
import { PreviewBadge } from "./PreviewBadge";

export function Footer() {
  return (
    <footer className="relative mt-24 print:hidden border-t border-line bg-ink-2/60">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-blue-2 to-transparent" />
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr] lg:px-8">
        <div>
          <Logo />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-mute">
            ALPHA Sports Fest. Fifteen sports, one arena, and a crown for the college that rules the game.
          </p>
          <PreviewBadge className="mt-5" />
        </div>
        <div>
          <h4 className="mb-4 text-xs font-semibold uppercase tracking-[0.25em] text-sky">Fest</h4>
          <ul className="space-y-2.5 text-sm text-white/75">
            <li><Link className="hover:text-white" href="/#events">Explore Events</Link></li>
            <li><Link className="hover:text-white" href="/#clmeet">CL Meet</Link></li>
            <li><Link className="hover:text-white" href="/leaderboard">Leaderboard</Link></li>
            <li><Link className="hover:text-white" href="/#legacy">Legacy</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="mb-4 text-xs font-semibold uppercase tracking-[0.25em] text-sky">Participants</h4>
          <ul className="space-y-2.5 text-sm text-white/75">
            <li><Link className="hover:text-white" href="/my-events">My Events</Link></li>
            <li><Link className="hover:text-white" href="/rep">CL / ACL Login</Link></li>
            <li><Link className="hover:text-white" href="/admin">Organiser Portal</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line py-6 text-center text-xs text-mute">
        © ALPHA Sports Fest · Rule the Game
      </div>
    </footer>
  );
}
