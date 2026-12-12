import { LinkButton } from "@/components/ui/Button";
import { StatusPill } from "@/components/ui/Badge";
import type { AlphaEvent, Paragraph } from "@/lib/types";
import { Paragraphs, Reveal, Scramble } from "./fx";

/** CL Meet: follows the status set in the admin portal. */
export function ClMeet({ ev, paragraphs }: { ev?: AlphaEvent; paragraphs?: Paragraph[] }) {
  const status = ev?.reg_status ?? "coming_soon";
  return (
    <section id="clmeet" className="relative scroll-mt-20 py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="relative overflow-hidden rounded-[2rem] border border-sky/20 bg-gradient-to-br from-blue/30 via-panel to-ink-2 p-6 sm:p-12 lg:p-16">
            <div className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-sky/20 blur-[100px]" />
            <div className="pointer-events-none absolute -bottom-10 right-6 select-none font-metal text-[9rem] leading-none text-white/[0.04] sm:text-[16rem]">CL</div>
            <div className="relative grid gap-10 lg:grid-cols-[1.3fr_1fr] lg:items-center">
              <div>
                <p className="mb-3 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.3em] text-sky"><span className="h-px w-8 bg-sky" /> Pre-Fest</p>
                <h2 className="font-display text-5xl uppercase leading-[0.9] text-white sm:text-7xl"><Scramble text="CL MEET" /></h2>
                <p className="mt-5 max-w-xl text-base leading-relaxed text-white/75">
                  Before the first whistle, every college&apos;s CL and ACL meet the organisers. One registration per college: the CL and the ACL are registered together on one pass.
                </p>
                <Paragraphs items={paragraphs} className="mt-4 max-w-xl text-white/75" />
                <div className="mt-7 flex flex-wrap items-center gap-4">
                  <StatusPill status={status} />
                  {status === "open" && <LinkButton href="/rep?event=cl-meet" size="lg">Register for CL Meet</LinkButton>}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                {[{ r: "CL", t: "Captain Lead" }, { r: "ACL", t: "Assistant Captain Lead" }].map((x, i) => (
                  <div key={x.r} className="rounded-2xl border border-white/10 bg-ink/60 p-5 backdrop-blur motion-safe:animate-float" style={{ animationDelay: `${i * 1.2}s` }}>
                    <span className="grid size-12 place-items-center rounded-xl bg-blue font-metal text-lg text-white shadow-[0_0_30px_-4px_rgba(47,107,255,0.9)]">{x.r}</span>
                    <p className="mt-4 font-display text-xl uppercase text-white">{x.t}</p>
                    <p className="mt-1 text-xs text-mute">One per college</p>
                  </div>
                ))}
                <div className="col-span-2 rounded-2xl border border-dashed border-sky/30 p-4 text-center text-sm text-sky">
                  1 college = 1 pair = 1 QR pass
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
