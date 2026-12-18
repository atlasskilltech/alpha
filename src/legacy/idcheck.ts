/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * ID verification box, used for every participant on the CL/ACL sign-up, the CL/ACL registration form, the PRNC
 * sign-up and the PRNC entry form. The person picks a Government ID and a University ID; as soon as both are chosen
 * they are sent to /api/idcheck with the name typed next to them, and the box shows a green tick (Approved), a red
 * cross with the reasons (Rejected: re-upload) or "waiting for the fest office" (Pending). The token it gets back is
 * sent with the form; the server refuses the form without a passing check.
 */
import { api, esc, Scope, toast } from "./common";

const ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf,image/*";
const RE_UPLOAD = "Please re-upload both documents. Make sure the photos are sharp, well lit, and fully visible.";

/** The box. role: CL, ACL, PRNC, Captain, Participant or Player. token: an earlier check (when editing). */
export function idBox(role: string, token = "") {
  const pick = (doc: "gov" | "uni", title: string, hint: string) => `<label class="idv-file" data-doc="${doc}">
      <input type="file" accept="${ACCEPT}" data-doc="${doc}">
      <span class="idv-ico" aria-hidden="true">${doc === "gov" ? "🪪" : "🎓"}</span>
      <span class="idv-txt"><b>${title}</b><small>${hint}</small><em class="idv-fname">Choose photo or PDF</em></span>
    </label>`;
  return `<div class="idv" data-role="${esc(role)}" data-token="${esc(token)}">
    <div class="idv-head"><span>ID verification *</span><span class="idv-tag"></span></div>
    <div class="idv-files">
      ${pick("gov", "Government ID", "Aadhaar, PAN, Passport, Licence, Voter ID")}
      ${pick("uni", "University ID", "College / University ID card")}
    </div>
    <div class="idv-out"></div>
  </div>`;
}

const files = new WeakMap<HTMLElement, { gov?: File; uni?: File }>();

/** The name typed for the person this box belongs to. */
function nameInput(box: HTMLElement): HTMLInputElement | null {
  const wrap = box.closest(".person, .member") || box.closest("form");
  return wrap?.querySelector<HTMLInputElement>('input[name="name"], input[name="m_name"], #sName') || null;
}
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Makes a phone photo small enough to upload quickly (longest side 1800 px, JPEG). PDFs are sent as they are. */
async function prepare(f: File): Promise<{ type: string; data: string }> {
  const asUrl = (b: Blob) => new Promise<string>((ok, bad) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = bad; r.readAsDataURL(b); });
  if (f.type === "application/pdf") {
    if (f.size > 8 * 1024 * 1024) throw new Error("The PDF is too big (max 8 MB)");
    return { type: f.type, data: await asUrl(f) };
  }
  try {
    const bmp = await createImageBitmap(f);
    const k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
    const cv = document.createElement("canvas");
    cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
    const g = cv.getContext("2d")!;
    g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height);
    g.drawImage(bmp, 0, 0, cv.width, cv.height);
    bmp.close?.();
    let q = 0.88, blob: Blob | null = null;
    do { blob = await new Promise<Blob | null>((ok) => cv.toBlob(ok, "image/jpeg", q)); q -= 0.12; } while (blob && blob.size > 1_200_000 && q > 0.4);
    if (!blob) throw new Error("no blob");
    return { type: "image/jpeg", data: await asUrl(blob) };
  } catch {
    if (!/^image\/(jpeg|png|webp|gif)$/.test(f.type)) throw new Error("This photo can't be read. Upload a JPG or PNG photo, or a PDF.");
    if (f.size > 8 * 1024 * 1024) throw new Error("The photo is too big (max 8 MB)");
    return { type: f.type, data: await asUrl(f) };
  }
}

function paint(box: HTMLElement, r: any) {
  const out = box.querySelector<HTMLElement>(".idv-out")!, tag = box.querySelector<HTMLElement>(".idv-tag")!;
  box.dataset.status = r?.status || "";
  box.classList.remove("ok", "bad", "wait", "busy");
  if (!r) { out.innerHTML = ""; tag.textContent = ""; return; }
  const row = (label: string, d: any) => d ? `<div class="idv-read"><span>${label}</span><b>${esc(d.name || "—")}</b>${d.id_number ? `<small>${esc(d.id_number)}</small>` : ""}</div>` : "";
  const read = r.gov || r.uni ? `<div class="idv-reads">${row("Government ID", r.gov)}${row("University ID", r.uni)}</div>` : "";
  if (r.status === "approved") {
    box.classList.add("ok"); tag.textContent = "Approved";
    out.innerHTML = `<div class="idv-res"><div class="idv-big">✓</div><div><b>Approved</b><p>Identity verified${r.reviewed ? " by the fest office" : ""}. Continue to the next step.</p></div></div>${read}
      <button type="button" class="idv-link" data-idv-redo>Upload different IDs</button>`;
  } else if (r.status === "rejected") {
    box.classList.add("bad"); tag.textContent = "Rejected";
    out.innerHTML = `<div class="idv-res"><div class="idv-big">✕</div><div><b>Rejected</b>
      <ul>${(r.reasons || []).map((x: string) => `<li>${esc(x)}</li>`).join("") || "<li>The documents could not be verified.</li>"}</ul>
      <p>${RE_UPLOAD}</p></div></div>${read}
      <button type="button" class="btn btn-ghost btn-sm" data-idv-redo>Re-upload documents</button>`;
  } else {
    box.classList.add("wait"); tag.textContent = "Pending";
    out.innerHTML = `<div class="idv-res"><div class="idv-big">⏳</div><div><b>Uploaded · waiting for the fest office</b>
      <p>${esc((r.reasons || [])[0] || "The fest office will check these IDs.")} You can continue.</p></div></div>
      <button type="button" class="idv-link" data-idv-redo>Upload different IDs</button>`;
  }
}

function reset(box: HTMLElement) {
  files.set(box, {});
  box.dataset.token = ""; box.dataset.name = "";
  box.querySelectorAll<HTMLInputElement>("input[type=file]").forEach((i) => { i.value = ""; });
  box.querySelectorAll<HTMLElement>(".idv-file").forEach((l) => l.classList.remove("has"));
  box.querySelectorAll<HTMLElement>(".idv-fname").forEach((e) => { e.textContent = "Choose photo or PDF"; });
  box.querySelector(".idv-files")?.removeAttribute("hidden");
  paint(box, null);
}

async function verify(box: HTMLElement) {
  const f = files.get(box) || {};
  if (!f.gov || !f.uni) return;
  const nm = nameInput(box)?.value.trim() || "";
  const out = box.querySelector<HTMLElement>(".idv-out")!;
  if (!nm) {
    out.innerHTML = `<div class="idv-hint">Type the full name above (as on the IDs), then the check starts.</div>`;
    return;
  }
  box.classList.remove("ok", "bad", "wait"); box.classList.add("busy");
  box.querySelector<HTMLElement>(".idv-tag")!.textContent = "Checking…";
  out.innerHTML = `<div class="idv-scan"><span class="idv-spin"></span><div><b>Scanning and reading both documents…</b>
    <ol><li>Reading the names and ID numbers</li><li>Checking the photos are clear and valid</li><li>Matching the names</li></ol></div></div>`;
  try {
    const [gov, uni] = await Promise.all([prepare(f.gov), prepare(f.uni)]);
    const r = await api("/api/idcheck", { body: { name: nm, role: box.dataset.role, gov, uni,
      college: document.querySelector<HTMLInputElement>("#sCollege")?.value.trim() || "" } });
    if (!box.isConnected) return;
    box.dataset.token = r.token; box.dataset.name = nm;
    if (r.status !== "rejected") box.querySelector(".idv-files")?.setAttribute("hidden", "");
    paint(box, r);
  } catch (err: any) {
    box.classList.remove("busy");
    box.dataset.token = "";
    box.querySelector<HTMLElement>(".idv-tag")!.textContent = "";
    out.innerHTML = `<div class="errbox" style="margin:10px 0 0">${esc(err.message)}</div>`;
  }
}

/** Shows the result of an earlier check (edit forms). */
async function restore(box: HTMLElement) {
  const t = box.dataset.token;
  if (!t || box.dataset.loaded) return;
  box.dataset.loaded = "1";
  try {
    const r = await api(`/api/idcheck/${encodeURIComponent(t)}`);
    if (!box.isConnected || box.dataset.token !== t) return;
    box.dataset.name = r.name;
    if (r.status !== "rejected") box.querySelector(".idv-files")?.setAttribute("hidden", "");
    paint(box, r);
  } catch { box.dataset.token = ""; }
}

/** Wires every ID box inside root (now and later: forms are redrawn). */
export function initIdChecks(scope: Scope, root: HTMLElement) {
  const scan = () => root.querySelectorAll<HTMLElement>(".idv[data-token]:not([data-loaded])").forEach((b) => { if (b.dataset.token) restore(b); });
  scan();
  const mo = new MutationObserver(scan);
  mo.observe(root, { childList: true, subtree: true });
  scope.add(() => mo.disconnect());

  scope.on(root, "change", (e: Event) => {
    const inp = e.target as HTMLInputElement;
    if (inp.type !== "file" || !inp.dataset.doc) return;
    const box = inp.closest<HTMLElement>(".idv"); if (!box) return;
    const f = inp.files?.[0];
    const cur = files.get(box) || {};
    cur[inp.dataset.doc as "gov" | "uni"] = f;
    files.set(box, cur);
    const lab = inp.closest<HTMLElement>(".idv-file")!;
    lab.classList.toggle("has", Boolean(f));
    lab.querySelector<HTMLElement>(".idv-fname")!.textContent = f ? f.name : "Choose photo or PDF";
    box.dataset.token = ""; box.dataset.status = "";
    if (cur.gov && cur.uni) verify(box);
    else box.querySelector<HTMLElement>(".idv-out")!.innerHTML = `<div class="idv-hint">Now choose the ${cur.gov ? "University" : "Government"} ID.</div>`;
  });
  scope.on(root, "click", (e: Event) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-idv-redo]"); if (!b) return;
    const box = b.closest<HTMLElement>(".idv")!;
    reset(box);
    box.querySelector<HTMLInputElement>('input[data-doc="gov"]')?.click();
  });
  // a name typed after the files were chosen starts the check; a changed name needs a new check
  scope.on(root, "change", (e: Event) => {
    const inp = e.target as HTMLInputElement;
    if (!inp.matches('input[name="name"], input[name="m_name"], #sName')) return;
    const wrap = inp.closest(".person, .member") || inp.closest("form");
    const box = wrap?.querySelector<HTMLElement>(".idv"); if (!box) return;
    const f = files.get(box) || {};
    if (box.dataset.token && box.dataset.name && norm(box.dataset.name) !== norm(inp.value)) {
      box.dataset.token = "";
      if (f.gov && f.uni) verify(box);
      else { reset(box); box.querySelector<HTMLElement>(".idv-out")!.innerHTML = `<div class="idv-hint">The name changed. Upload the IDs again for ${esc(inp.value.trim())}.</div>`; }
    } else if (!box.dataset.token && f.gov && f.uni) verify(box);
  });
}

/** The token of the ID box inside el (a .person or .member), or "". */
export const idToken = (el: Element | null | undefined) => {
  const b = el?.querySelector<HTMLElement>(".idv");
  return b && b.dataset.status !== "rejected" ? b.dataset.token || "" : "";
};

/** Before sending a form: every ID box must have a passing check. Shows a message and returns false when not. */
export function idsReady(form: ParentNode) {
  for (const box of form.querySelectorAll<HTMLElement>(".idv")) {
    const who = nameInput(box)?.value.trim() || box.dataset.role || "Participant";
    let msg = "";
    if (box.classList.contains("busy")) msg = `${who}: wait for the ID check to finish.`;
    else if (!box.dataset.token) msg = `${who}: upload the Government ID and University ID.`;
    else if (box.dataset.status === "rejected") msg = `${who}: ID verification was rejected. Re-upload both documents.`;
    else if (box.dataset.name && norm(box.dataset.name) !== norm(nameInput(box)?.value || box.dataset.name)) msg = `${who}: the name changed, verify the IDs again.`;
    if (msg) {
      toast(msg, "err", 5000);
      box.scrollIntoView({ behavior: "smooth", block: "center" });
      box.classList.add("idv-need");
      setTimeout(() => box.classList.remove("idv-need"), 1600);
      return false;
    }
  }
  return true;
}
