/** /sponsors: sends the sponsorship enquiry form to /api/sponsors. */
import { api, esc, Scope } from "./common";

export function initSponsors(scope: Scope) {
  const form = document.getElementById("sponsorForm") as HTMLFormElement | null;
  const err = document.getElementById("spErr"), send = document.getElementById("spSend") as HTMLButtonElement | null;
  const done = document.getElementById("spDone"), doneText = document.getElementById("spDoneText");
  if (!form || !err || !send || !done) return;
  let alive = true;
  scope.add(() => { alive = false; });

  const showErr = (msg: string, field?: HTMLElement | null) => {
    err.innerHTML = `<div class="errbox">${esc(msg)}</div>`;
    field?.focus();
  };
  const val = (n: string) => String((form.elements.namedItem(n) as HTMLInputElement | null)?.value || "").trim();
  const el = (n: string) => form.elements.namedItem(n) as HTMLElement | null;

  scope.on(form, "submit", async (e: Event) => {
    e.preventDefault();
    err.innerHTML = "";
    const body = {
      name: val("name"), email: val("email"), phone: val("phone"), company: val("company"),
      sponsor_type: val("sponsor_type"), message: val("message"), website: val("website"),
    };
    if (body.name.length < 2) return showErr("Enter your full name", el("name"));
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(body.email)) return showErr("Enter a valid email address", el("email"));
    if (body.phone.replace(/\D/g, "").length < 10) return showErr("Enter a valid 10-digit phone number", el("phone"));
    if (!body.company) return showErr("Enter your company name", el("company"));
    if (!body.sponsor_type) return showErr("Choose the type of sponsorship", el("sponsor_type"));
    if (body.message.length < 5) return showErr("Write a short message about your sponsorship", el("message"));

    send.disabled = true; send.textContent = "Sending…";
    try {
      const res = await api<{ message?: string }>("/api/sponsors", { body });
      if (!alive) return;
      form.reset();
      form.hidden = true; done.hidden = false;
      if (res.message && doneText) doneText.textContent = res.message;
      done.scrollIntoView({ behavior: "smooth", block: "center" });
    } catch (x) {
      if (alive) showErr((x as Error).message || "Could not send. Please try again.");
    } finally {
      send.disabled = false; send.textContent = "Send message";
    }
  });
  const again = document.getElementById("spAgain");
  if (again) scope.on(again, "click", () => { done.hidden = true; form.hidden = false; el("name")?.focus(); });
}
