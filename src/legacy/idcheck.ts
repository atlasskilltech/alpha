/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * ID verification box, used for every participant on the CL/ACL sign-up, the CL/ACL registration form, the PRNC
 * sign-up and the PRNC entry form. The person enters the date of birth and picks a Government ID and a University ID;
 * as soon as both are chosen they are sent to /api/idcheck with the name typed next to them. Each document gets its own
 * status (Verified, Pending review, Rejected, Verification Error) and can be replaced on its own; the whole check is
 * Verified only when both documents are. The token it gets back is sent with the form; the server refuses the form
 * without a passing check.
 */
import { api, esc, Scope, toast } from "./common";

const ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf,image/*";
const RE_UPLOAD = "Please re-upload both documents. Make sure the photos are sharp, well lit, and fully visible.";

/** The box. role: CL, ACL, PRNC, Captain, Participant or Player. token: an earlier check (when editing). */
export function idBox(role: string, token = "") {
  const pick = (doc: "gov" | "uni", title: string, hint: string) => `<label class="idv-file" data-doc="${doc}">
      <input type="file" accept="${ACCEPT}" data-doc="${doc}">
      <span class="idv-txt"><b>${title}</b><small>${hint}</small><em class="idv-fname">Choose photo or PDF</em></span>
    </label>`;
  return `<div class="idv" data-role="${esc(role)}" data-token="${esc(token)}">
    <div class="idv-head"><span>ID verification *</span><span class="idv-tag"></span></div>
    <label class="idv-dobrow"><span>Date of birth * <small>as printed on the Government ID</small></span>
      <input type="date" class="idv-dob" max="${new Date().toISOString().slice(0, 10)}" min="1950-01-01"></label>
    <div class="idv-files">
      ${pick("gov", "Government ID", "Aadhaar, PAN, Passport, Driving Licence, Voter ID")}
      ${pick("uni", "University ID", "Your college / university ID card (not ABC / APAAR, marksheet or fee receipt)")}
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

const CHIP: Record<string, [string, string]> = {
  verified: ["ok", "Verified"], pending: ["wait", "Pending review"], rejected: ["bad", "Rejected"],
  error: ["bad", "Verification Error"], not_uploaded: ["", "Not Uploaded"],
};

/** One document's card: its status, what was read (ID number masked), the reasons, and a Replace button. */
function docCard(which: "gov" | "uni", d: any, canReplace: boolean) {
  const title = which === "gov" ? "Government ID" : "University ID";
  const [cls, label] = CHIP[d?.status] || CHIP.not_uploaded;
  const reasons = (d?.reasons || []).filter(Boolean);
  return `<div class="idv-doc ${cls}"><div class="idv-doc-h"><span>${title}</span><b class="idv-chip ${cls}">${label}</b></div>
    ${d?.name ? `<div class="idv-doc-n">${esc(d.name)}${d.id_number ? ` <small>${esc(d.id_number)}</small>` : ""}</div>` : ""}
    ${reasons.length && d?.status !== "verified" ? `<ul>${reasons.map((x: string) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
    ${canReplace ? `<button type="button" class="idv-link" data-idv-replace="${which}">Replace ${title}</button>` : ""}</div>`;
}

function paint(box: HTMLElement, r: any) {
  const out = box.querySelector<HTMLElement>(".idv-out")!, tag = box.querySelector<HTMLElement>(".idv-tag")!;
  box.dataset.status = r?.status || "";
  box.classList.remove("ok", "bad", "wait", "busy");
  if (!r) { out.innerHTML = ""; tag.textContent = ""; return; }
  const cards = `<div class="idv-docs">${docCard("gov", r.gov, r.gov?.status !== "verified")}${docCard("uni", r.uni, r.uni?.status !== "verified")}</div>`;
  const again = `<button type="button" class="idv-link" data-idv-redo>Upload both documents again</button>`;
  if (r.status === "approved") {
    box.classList.add("ok"); tag.textContent = "Verified";
    out.innerHTML = `<div class="idv-res"><div class="idv-big">✓</div><div><b>Verified</b><p>Both documents are verified${r.reviewed ? " by the fest office" : ""}. Continue to the next step.</p></div></div>${cards}${again}`;
  } else if (r.status === "rejected") {
    box.classList.add("bad"); tag.textContent = "Action required";
    out.innerHTML = `<div class="idv-res"><div class="idv-big">✕</div><div><b>Action required</b>
      <p>Replace the document marked below. ${RE_UPLOAD}</p></div></div>${cards}${again}`;
  } else {
    box.classList.add("wait"); tag.textContent = "Pending review";
    out.innerHTML = `<div class="idv-res"><div class="idv-big">⏳</div><div><b>Uploaded · pending review by the fest office</b>
      <p>You can continue. The fest office checks the document marked Pending, and you get an email with the result.</p></div></div>${cards}${again}`;
  }
}

function reset(box: HTMLElement) {
  files.set(box, {});
  box.dataset.token = ""; box.dataset.name = ""; box.dataset.prev = ""; box.dataset.replace = "";
  box.querySelectorAll<HTMLInputElement>("input[type=file]").forEach((i) => { i.value = ""; });
  box.querySelectorAll<HTMLElement>(".idv-file").forEach((l) => { l.classList.remove("has"); l.hidden = false; });
  box.querySelectorAll<HTMLElement>(".idv-fname").forEach((e) => { e.textContent = "Choose photo or PDF"; });
  box.querySelector(".idv-files")?.removeAttribute("hidden");
  paint(box, null);
}

/** Opens one document's picker to replace it; the other document is kept from the last attempt. */
function replaceDoc(box: HTMLElement, which: "gov" | "uni") {
  const prev = box.dataset.token || box.dataset.prev || "";
  files.set(box, {});
  box.dataset.prev = prev; box.dataset.replace = which; box.dataset.token = "";
  box.querySelectorAll<HTMLElement>(".idv-file").forEach((l) => {
    l.hidden = l.dataset.doc !== which; l.classList.remove("has");
    l.querySelector<HTMLInputElement>("input")!.value = "";
    l.querySelector<HTMLElement>(".idv-fname")!.textContent = "Choose photo or PDF";
  });
  box.querySelector(".idv-files")?.removeAttribute("hidden");
  box.querySelector<HTMLInputElement>(`input[data-doc="${which}"]`)?.click();
}

const dobOf = (box: HTMLElement) => box.querySelector<HTMLInputElement>(".idv-dob")?.value || "";

async function verify(box: HTMLElement) {
  const f = files.get(box) || {};
  const replace = box.dataset.replace as "gov" | "uni" | "";
  if (replace ? !f[replace] : !f.gov || !f.uni) return;
  const nm = nameInput(box)?.value.trim() || "";
  const out = box.querySelector<HTMLElement>(".idv-out")!;
  if (!nm) {
    out.innerHTML = `<div class="idv-hint">Type the full name above (as on the IDs), then the check starts.</div>`;
    return;
  }
  if (!dobOf(box)) {
    out.innerHTML = `<div class="idv-hint">Enter the date of birth, then the check starts.</div>`;
    box.querySelector<HTMLInputElement>(".idv-dob")?.focus();
    return;
  }
  box.classList.remove("ok", "bad", "wait"); box.classList.add("busy");
  box.querySelector<HTMLElement>(".idv-tag")!.textContent = "Checking…";
  out.innerHTML = `<div class="idv-scan"><span class="idv-spin"></span><div><b>Scanning and reading ${replace ? "the new document" : "both documents"}…</b>
    <ol><li>Reading the names, date of birth and ID numbers</li><li>Checking the documents are clear and valid</li><li>Matching them with the details entered</li></ol></div></div>`;
  try {
    const wrap = box.closest(".person, .member") || box.closest("form");
    const email = wrap?.querySelector<HTMLInputElement>('input[name="email"], input[name="m_email"], #sEmail')?.value.trim() || "";
    const body: any = { name: nm, dob: dobOf(box), role: box.dataset.role, email,
      college: document.querySelector<HTMLInputElement>("#sCollege")?.value.trim() || "" };
    if (replace) { body.prev = box.dataset.prev; body[replace] = await prepare(f[replace]!); } else {
      [body.gov, body.uni] = await Promise.all([prepare(f.gov!), prepare(f.uni!)]);
    }
    const r = await api("/api/idcheck", { body });
    if (!box.isConnected) return;
    box.dataset.token = r.token; box.dataset.name = nm; box.dataset.prev = ""; box.dataset.replace = "";
    box.querySelector(".idv-files")?.setAttribute("hidden", "");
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
    const dob = box.querySelector<HTMLInputElement>(".idv-dob");
    if (dob && r.dob) dob.value = r.dob;
    box.querySelector(".idv-files")?.setAttribute("hidden", "");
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
    if (box.dataset.replace ? cur[box.dataset.replace as "gov" | "uni"] : cur.gov && cur.uni) verify(box);
    else box.querySelector<HTMLElement>(".idv-out")!.innerHTML = `<div class="idv-hint">Now choose the ${cur.gov ? "University" : "Government"} ID.</div>`;
  });
  scope.on(root, "click", (e: Event) => {
    const rp = (e.target as HTMLElement).closest<HTMLElement>("[data-idv-replace]");
    if (rp) { replaceDoc(rp.closest<HTMLElement>(".idv")!, rp.dataset.idvReplace as "gov" | "uni"); return; }
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-idv-redo]"); if (!b) return;
    const box = b.closest<HTMLElement>(".idv")!;
    reset(box);
    box.querySelector<HTMLInputElement>('input[data-doc="gov"]')?.click();
  });
  // a date of birth entered after the files were chosen starts the check; a changed one needs a new check
  scope.on(root, "change", (e: Event) => {
    const inp = e.target as HTMLInputElement;
    if (!inp.classList.contains("idv-dob")) return;
    const box = inp.closest<HTMLElement>(".idv")!;
    const f = files.get(box) || {};
    if (box.dataset.replace ? f[box.dataset.replace as "gov" | "uni"] : f.gov && f.uni) verify(box);
    else if (box.dataset.token) { // a new date needs a new check
      reset(box);
      box.querySelector<HTMLElement>(".idv-out")!.innerHTML = `<div class="idv-hint">The date of birth changed. Upload both IDs again.</div>`;
    }
  });
  // CLs and ACLs may not take part: warn as soon as their email or phone is typed for a participant
  scope.on(root, "change", async (e: Event) => {
    const inp = e.target as HTMLInputElement;
    if (!inp.matches('input[name="email"], input[name="phone"], input[name="m_phone"], input[name="m_email"]')) return;
    const wrap = inp.closest<HTMLElement>(".person, .member"); if (!wrap) return;
    const role = wrap.querySelector<HTMLElement>(".idv")?.dataset.role || "";
    if (role === "CL" || role === "ACL") return;
    const v = inp.value.trim(); if (!v) return;
    try {
      const nm = wrap.querySelector<HTMLInputElement>('input[name="name"], input[name="m_name"]')?.value.trim() || "";
      const r = await api("/api/eligibility", { body: inp.name.endsWith("email") ? { email: v } : { phone: v, name: nm } });
      wrap.querySelector(".idv-clacl")?.remove();
      if (!r.eligible) {
        inp.insertAdjacentHTML("afterend", `<div class="errbox idv-clacl" style="margin:6px 0 0">${esc(r.message)}</div>`);
        toast(r.message, "err", 5000);
      }
    } catch { /* the server checks again on submit */ }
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
