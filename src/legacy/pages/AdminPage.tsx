"use client";
/**
 * Organiser portal: the markup of the original static/admin.html, with the same classes and ids.
 * The behaviour is a port of static/admin.js (src/legacy/admin.ts) that runs once this is on screen.
 */
import { initAdmin } from "../admin";
import { initCommon } from "../common";
import { useLegacy } from "../useLegacy";

/** CSV + Excel download buttons; admin.ts handles the clicks. */
const Exp = ({ k, label }: { k: string; label: string }) => (
  <div className="exp-bar"><span className="muted">{label}</span><span className="exp-btns">
    <button type="button" className="btn btn-ghost btn-sm" data-export={k} data-kind="csv">⬇ CSV</button>
    <button type="button" className="btn btn-ghost btn-sm" data-export={k} data-kind="xlsx">⬇ Excel</button></span></div>
);
const h3 = { fontSize: "1.6rem", color: "#fff" } as const;
const mutedP = { fontSize: ".9rem", margin: "6px 0 16px" } as const;

export function AdminPage() {
  useLegacy((scope) => {
    initCommon(scope);
    initAdmin(scope);
  });

  return (
    <>
      <main id="login" className="page" style={{ minHeight: "100vh", display: "grid", placeItems: "center" }}>
        <div className="wrap" style={{ maxWidth: 440 }}>
          <div className="card panel">
            <div className="logo" style={{ justifyContent: "center", marginBottom: 8 }}>ALPHA <b>·</b> <small>ADMIN</small></div>
            <h2 style={{ textAlign: "center", fontSize: "2rem", margin: "14px 0 18px" }}>Organiser login</h2>
            <a className="btn btn-primary" id="googleLogin" href="/api/auth/google" style={{ width: "100%", gap: 10 }}>
              <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
              Sign in with Google
            </a>
            <div className="muted" style={{ textAlign: "center", fontSize: ".8rem", margin: "8px 0 18px" }}>Super Admin</div>
            <form id="loginForm">
              <div className="field"><label>Admin Department password</label><input type="password" id="pw" autoComplete="current-password" required /></div>
              <div id="loginErr"></div>
              <button className="btn btn-ghost" style={{ width: "100%" }} type="submit">Enter portal</button>
            </form>
          </div>
        </div>
      </main>

      <div id="app" className="hidden">
        <div className="adm-top">
          <div className="wrap">
            <div className="logo">ALPHA <b>·</b> <small>ADMIN</small></div>
            <div style={{ display: "flex", gap: 8 }}><a className="btn btn-ghost btn-sm" href="/" target="_blank">Site ↗</a><button className="btn btn-ghost btn-sm" id="logout">Log out</button></div>
          </div>
          <div className="adm-tabs" id="tabs">
            <button data-tab="dash" className="on">Dashboard</button>
            <button data-tab="regs">Registrations</button>
            <button data-tab="score">Scoring</button>
            <button data-tab="scan">Check-in / QR</button>
            <button data-tab="records">College Records</button>
            <button data-tab="colleges">Colleges &amp; CL/ACL</button>
            <button data-tab="msgs">Messages</button>
            <button data-tab="events">Events &amp; Window</button>
            <button data-tab="countdown">Countdown</button>
            <button data-tab="music">Music</button>
            <button data-tab="gallery">Legacy Gallery</button>
            <button data-tab="sheet">Google Sheet</button>
            <button data-tab="content">Page Text</button>
            <button data-tab="prnc">PRNC</button>
            <button data-tab="sponsors">Sponsors</button>
            <button data-tab="verify">Verification</button>
            <button data-tab="access">Access</button>
          </div>
        </div>

        <main className="page" style={{ paddingTop: 28 }}><div className="wrap">

          <section className="tab" id="tab-dash" style={{ padding: 0 }}>
            <div className="stats" id="stats"></div>
            <Exp k="dash" label="Events overview" />
            <div className="card tbl-wrap" style={{ padding: 18 }}><table className="data" style={{ minWidth: 720 }}><thead><tr><th>Event</th><th>Capacity tracker</th><th>Registrations</th><th>Checked in</th><th>Status</th><th>Registration</th></tr></thead><tbody id="evStats"></tbody></table></div>
          </section>

          <section className="tab hidden" id="tab-regs" style={{ padding: 0 }}>
            <div className="toolbar">
              <input id="rq" placeholder="Search name, ref, email, phone, college…" />
              <select id="rEvent"></select>
              <select id="rCollege"></select>
              <select id="rSource" defaultValue="" aria-label="Source">
                <option value="">College + PRNC</option><option value="contingent">College contingents only</option>
                <option value="prnc">PRNC only</option><option value="flag">⚠ CL / ACL flagged</option>
              </select>
              <button type="button" className="btn btn-ghost btn-sm" data-export="regs" data-kind="csv">⬇ CSV</button>
              <button type="button" className="btn btn-ghost btn-sm" data-export="regs" data-kind="xlsx">⬇ Excel</button>
            </div>
            <div className="card tbl-wrap" style={{ padding: 0 }}><table className="data" style={{ minWidth: 1160 }}><thead><tr>
              <th>Ref</th><th>Event</th><th>Name</th><th>Phone</th><th>Email</th><th>College</th><th>PRNC Code</th><th>Registered by</th><th>Confirmation</th><th>Entry</th><th></th></tr></thead>
              <tbody id="regRows"></tbody></table></div>
            <div className="danger-zone">
              <h3 style={{ fontSize: "1.5rem", color: "var(--bad)" }}>Clear entries (testing → go live)</h3>
              <p className="muted" style={{ fontSize: ".9rem", margin: "8px 0 14px" }}>Deletes registrations, scores and check-ins. Removes them from the Google Sheet on next sync. This cannot be undone. Download a backup first.</p>
              <div className="toolbar" style={{ margin: 0 }}>
                <select id="clearEvent" style={{ maxWidth: 260 }}></select>
                <input id="clearConfirm" placeholder="Type DELETE to confirm" style={{ maxWidth: 220 }} />
                <button className="btn btn-danger" id="clearBtn">Clear entries</button>
              </div>
            </div>
          </section>

          <section className="tab hidden" id="tab-score" style={{ padding: 0 }}>
            <div className="toolbar">
              <select id="sEvent" style={{ maxWidth: 320 }}></select>
              <select id="sStatus" style={{ maxWidth: 200 }}><option value="upcoming">Upcoming</option><option value="live">● Live now</option><option value="completed">Completed</option></select>
              <input id="sq" placeholder="Filter by name or ref" style={{ maxWidth: 260 }} />
              <span className="muted" style={{ fontSize: ".85rem" }}>Enter points, then Enter or Save. Leaderboard updates instantly.</span>
            </div>
            <Exp k="score" label="Scores of the selected event" />
            <div className="card tbl-wrap" style={{ padding: 0 }}><table className="data"><thead><tr><th>#</th><th>Ref</th><th>Participant / Team</th><th>College</th><th>Points</th><th></th></tr></thead><tbody id="scoreRows"></tbody></table></div>
          </section>

          <section className="tab hidden" id="tab-scan" style={{ padding: 0 }}>
            {/* On phones the columns melt into one list: camera first, then the result, then the other ways in (alpha.css). */}
            <div className="scan-grid">
              <div className="scan-col">
                <div className="card panel scan-cam-card">
                  <h3 style={h3}>Scan QR at the gate</h3>
                  <p className="muted scan-help" style={mutedP}>Point the camera at the participant&apos;s QR. If the camera isn&apos;t available, upload a photo or screenshot of the QR, or paste the code.</p>
                  <div className="scan-box" id="scanBox"><video id="cam" playsInline muted></video><canvas id="cnv" style={{ display: "none" }}></canvas></div>
                  <div className="scan-btns">
                    <button className="btn btn-primary" id="camBtn">Start camera</button>
                    <button className="btn btn-ghost" id="camStop" disabled>Stop</button>
                  </div>
                </div>
                <div className="card panel scan-alt">
                  <div className="field"><label>Upload QR image (photo or screenshot)</label>
                    <input type="file" id="qrFile" accept="image/*" /></div>
                  <div className="field" style={{ marginBottom: 0 }}><label>Or type the ticket code (e.g. ALP-SW5M9G)</label>
                    <div className="scan-manual"><input id="manual" placeholder="ALP-SW5M9G, ticket link or QR text" /><button className="btn btn-ghost" id="manualBtn">Verify</button></div></div>
                </div>
              </div>
              <div className="scan-col">
                <div className="stats scan-stats">
                  <div className="card stat"><b id="ciTotal">0</b><span>Total checked in</span></div>
                  <div className="card stat"><b id="ciRate">0%</b><span>of registrations</span></div>
                </div>
                <div id="verdict" className="scan-verdict"><div className="card panel muted">Scan a QR to verify entry. Each QR = one event registration.</div></div>
                <div className="card scan-recent"><div className="section-title" style={{ margin: "0 0 10px", fontSize: "1.2rem" }}>Recent entries</div>
                  <div className="tbl-wrap"><table className="data"><tbody id="recent"></tbody></table></div></div>
              </div>
            </div>
          </section>

          <section className="tab hidden" id="tab-colleges" style={{ padding: 0 }}>
            <div style={{ display: "grid", gap: 18 }}>
              <div className="card panel">
                <h3 style={h3} id="collegeFormTitle">Add a college</h3>
                <p className="muted" style={{ fontSize: ".88rem", margin: "6px 0 14px" }}>Each college gets one CL and one ACL. Their PINs are created when you save and are shown once. They log in at <b>/rep</b> with their own email and PIN.</p>
                <form id="collegeForm" style={{ maxWidth: 760 }}>
                  <input type="hidden" name="id" />
                  <div className="grid2">
                    <div className="field"><label>College name *</label><input name="name" /></div>
                  </div>
                  <div className="section-title" style={{ fontSize: "1.05rem", margin: "8px 0" }}>CL</div>
                  <div className="grid2">
                    <div className="field"><label>Name</label><input name="cl_name" /></div>
                    <div className="field"><label>Phone</label><input name="cl_phone" inputMode="tel" /></div>
                  </div>
                  <div className="field"><label>Email</label><input name="cl_email" type="email" /></div>
                  <div className="section-title" style={{ fontSize: "1.05rem", margin: "8px 0" }}>ACL</div>
                  <div className="grid2">
                    <div className="field"><label>Name</label><input name="acl_name" /></div>
                    <div className="field"><label>Phone</label><input name="acl_phone" inputMode="tel" /></div>
                  </div>
                  <div className="field"><label>Email</label><input name="acl_email" type="email" /></div>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}><button className="btn btn-primary btn-sm" type="submit" id="collegeSubmit">Save college &amp; create PINs</button>
                    <button className="btn btn-ghost btn-sm" type="button" id="collegeCancel" hidden>Cancel edit</button></div>
                </form>
                <div id="pinBox" style={{ marginTop: 16 }}></div>
              </div>
              <Exp k="colleges" label="Colleges, CL & ACL" />
              <div className="card tbl-wrap" style={{ padding: 0 }}><table className="data" style={{ minWidth: 820 }}><thead><tr>
                <th>College</th><th>Regs</th><th>Active</th><th>Actions</th></tr></thead>
                <tbody id="collegeRows"></tbody></table></div>

              <div className="card panel">
                <h3 style={h3}>Register a participant for a college</h3>
                <p className="muted" style={{ fontSize: ".88rem", margin: "6px 0 14px" }}>For a college that could not register online. The participant appears in its registrations, and its CL and ACL see it.</p>
                <form id="manualRegForm" style={{ maxWidth: 760 }}>
                  <div className="grid2">
                    <div className="field"><label>College *</label><select name="cid" id="mrCollege" required></select></div>
                    <div className="field"><label>Event *</label><select name="event" id="mrEvent" required></select></div>
                    <div className="field"><label>Participant name *</label><input name="name" required /></div>
                    <div className="field"><label>Email *</label><input name="email" type="email" required /></div>
                    <div className="field"><label>Phone (10 digits) *</label><input name="phone" required /></div>
                    <div className="field"><label>Department &amp; year</label><input name="dept_year" /></div>
                  </div>
                  <div id="mrMsg"></div>
                  <button className="btn btn-primary btn-sm" type="submit">Register participant</button>
                </form>
              </div>
            </div>
          </section>

          <section className="tab hidden" id="tab-msgs" data-super="1" style={{ padding: 0 }}>
            <div className="grid2 adm-split">
              <div className="card panel">
                <h3 style={h3}>Confirmation messages</h3>
                <p className="muted" style={{ fontSize: ".9rem", margin: "6px 0 14px" }}>Each participant gets their QR entry pass by email when a CL / ACL or PRNC registers them. Nothing is sent on WhatsApp.</p>
                <label style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 16 }}><input type="checkbox" id="chEmail" style={{ width: "auto" }} /> Send confirmation emails</label>
                <button className="btn btn-primary btn-sm" id="chSave">Save</button>
                <div id="notifyStatus" className="muted" style={{ fontSize: ".85rem", marginTop: 16 }}></div>
              </div>
              <div className="card panel">
                <h3 style={{ fontSize: "1.4rem", color: "#fff" }}>Set up sending (on the server)</h3>
                <ol className="rules" style={{ listStyle: "decimal", paddingLeft: 20 }}>
                  <li><b>Email:</b> set SENDGRID_API_KEY. Emails are sent from tech@atlasuniversity.edu.in.</li>
                  <li>Set PUBLIC_BASE_URL to your website address so the ticket links in messages work.</li>
                </ol>
                <p className="muted" style={{ fontSize: ".82rem", marginTop: 12 }}>Without SENDGRID_API_KEY the log shows &quot;not configured&quot; instead of failing silently.</p>
              </div>
            </div>
            <div className="card tbl-wrap" style={{ padding: 0, marginTop: 18 }}><table className="data" style={{ minWidth: 720 }}><thead><tr>
              <th>Time</th><th>Participant</th><th>Ref</th><th>Channel</th><th>Sent to</th><th>Status</th></tr></thead>
              <tbody id="outRows"></tbody></table></div>
          </section>

          <section className="tab hidden" id="tab-events" style={{ padding: 0 }}>
            <div className="card panel" style={{ marginBottom: 18 }}>
              <h3 style={h3}>Registration window</h3>
              <p className="muted" style={mutedP}>Close or reopen registration for <b>all</b> events, including CL Meet, in one tap. Hidden events stay hidden. Each event can also be switched below.</p>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}><button className="btn btn-primary" id="winOpen">Open all registrations</button><button className="btn btn-danger" id="winClose">Close all registrations</button></div>
            </div>
            <div className="card panel">
              <h3 style={h3}>Events</h3>
              <p className="muted" style={mutedP}>Set each event&apos;s status (<b>Hidden</b> takes it off the website). Under <b>Edit event &amp; rules</b> you can change the event name, sports name, category, type, team minimum / maximum, event cap and rules. The organisers&apos; sheet is the default: <b>Reset to default</b> puts it back. Who can play (boys / girls / mixed) and one entry per college stay as in the sheet.</p>
              <div id="eventsAdmin" style={{ marginTop: 12 }}></div>
            </div>
          </section>

          <section className="tab hidden" id="tab-countdown" data-super="1" style={{ padding: 0 }}>
            <div className="card panel">
              <h3 style={h3}>Countdown bar</h3>
              <p className="muted" style={mutedP}>Set the date and time. The homepage counts down to it live. Times are India time (IST). Saving starts the progress bar from now.</p>
              <div className="field"><label><input type="checkbox" id="cdEnabled" style={{ width: "auto", marginRight: 8 }} /> Show the countdown on the site</label></div>
              <div className="grid2">
                <div className="field"><label>Countdown text</label><input id="cdLabel" maxLength={60} placeholder="Fest starts in" /></div>
                <div className="field"><label>Date and time (IST)</label><input id="cdTarget" type="datetime-local" /></div>
              </div>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                <button className="btn btn-primary btn-sm" id="cdSave">Save countdown</button>
                <span className="muted" id="cdStatus" style={{ fontSize: ".9rem" }}></span>
              </div>
            </div>
          </section>

          <section className="tab hidden" id="tab-music" data-super="1" style={{ padding: 0 }}>
            <div className="card panel">
              <h3 style={h3}>Background music</h3>
              <p className="muted" style={mutedP}>Upload a track you have the rights to (mp3, ogg, wav or m4a, up to 80 MB, full length). The track marked <b>On site</b> plays when visitors press Enter. Use <b>Use on site</b> to switch tracks.</p>
              <div className="toolbar" style={{ margin: "0 0 16px" }}>
                <input type="file" id="musicFile" accept=".mp3,.ogg,.wav,.m4a,audio/*" />
                <button className="btn btn-primary btn-sm" id="musicUpload">Upload track</button>
              </div>
              <div id="musicList"></div>
            </div>
          </section>

          <section className="tab hidden" id="tab-gallery" style={{ padding: 0 }}>
            <div className="card panel">
              <h3 style={h3}>Legacy gallery (Last year&apos;s ALPHA)</h3>
              <p className="muted" style={mutedP}>The photos and videos of the &quot;Last year&apos;s ALPHA&quot; collage on the home page, shown here the same way.
                <b> Drag</b> a tile to move it (or use the arrows), pick its <b>size</b>, <b>Replace</b> its file or <b>Delete</b> it. Changes go live straight away.
                Photos: jpg, png, webp, gif or avif up to 20 MB. Videos: mp4, webm or mov up to 150 MB (they play silently in the collage, with sound when opened).</p>
              <div className="toolbar" style={{ margin: "0 0 16px" }}>
                <input type="file" id="galFile" multiple accept="image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/webm,video/quicktime,.mov,.m4v" />
                <button className="btn btn-primary btn-sm" id="galUpload">Add photos / videos</button>
                <span className="muted" id="galStatus" style={{ fontSize: ".88rem" }}></span>
              </div>
              <input type="file" id="galReplace" hidden accept="image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/webm,video/quicktime,.mov,.m4v" />
              <div className="legacy-grid gal-admin" id="galGrid"></div>
            </div>
          </section>

          <section className="tab hidden" id="tab-records" style={{ padding: 0 }}>
            <div className="card panel" style={{ marginBottom: 14 }}>
              <h3 style={h3}>College records</h3>
              <p className="muted" style={{ fontSize: ".9rem", margin: "6px 0 10px" }}>Each college with every event it has registered for, every team and every participant (including team members), and its totals.</p>
              <div id="recordsTotals" className="stats adm-stats3" style={{ margin: 0 }}></div>
              <Exp k="records" label="Every participant of every college" />
            </div>
            <div id="recordsBox"></div>
          </section>

          <section className="tab hidden" id="tab-content" data-super="1" style={{ padding: 0 }}>
            <div className="card panel">
              <h3 style={h3}>Page text</h3>
              <p className="muted" style={mutedP}>Add, edit or delete the paragraphs for each heading. They appear on the website under that heading.</p>
              <div id="contentSections"></div>
            </div>
          </section>

          <section className="tab hidden" id="tab-prnc" style={{ padding: 0 }}>
            <div className="card panel" style={{ marginBottom: 18 }}>
              <h3 style={h3}>PRNC · Participant Registration Non-Contingent</h3>
              <p className="muted" style={mutedP}>PRNC is an independent system of individual registrations: any number of students of a college register on their own at <b>/prnc</b>, and each member gets their own PRNC Code (on screen and by email from tech@). A PRNC enters events themselves, or as captain of a team whose players each get their own record and code. PRNC entries are kept apart from the colleges: CLs and ACLs do not see them, and they do not count towards &ldquo;one entry per college&rdquo;. Only the Super Admin can change a member&apos;s details. <span id="prMailState"></span></p>
              <div id="prStats" className="stats adm-stats4" style={{ margin: 0 }}></div>
            </div>
            <div className="toolbar">
              <input id="prQ" placeholder="Search name, college, email, phone, PRNC code…" />
              <button className="btn btn-ghost btn-sm" id="prExport">⬇ Members CSV</button>
              <button className="btn btn-ghost btn-sm" id="prExportEntries">⬇ PRNC entries CSV</button>
              <button className="btn btn-ghost btn-sm" id="prSendUnsent">Email codes not sent yet</button>
            </div>
            <div className="card tbl-wrap" style={{ padding: 0 }}><table className="data" style={{ minWidth: 1100 }}><thead><tr>
              <th>Member</th><th>PRNC Code</th><th>College</th><th>Events</th><th>Entries</th><th>In review</th><th>Registered</th><th>Access</th><th></th></tr></thead>
              <tbody id="prRows"></tbody></table></div>
          </section>

          <section className="tab hidden" id="tab-verify" style={{ padding: 0 }}>
            <div className="card panel" style={{ marginBottom: 18 }}>
              <h3 style={h3}>ID verification</h3>
              <p className="muted" style={mutedP}>Every participant (CL, ACL, PRNC and each player) enters their date of birth and uploads a Government ID and a University ID. Each document gets its own status: <b>Verified</b>, <b>Pending</b> (waiting for you), <b>Rejected</b>, <b>Verification Error</b> (the automatic check could not run) or <b>Not Uploaded</b>; the whole check is Verified only when both are. The AI reads the name, date of birth and ID numbers (stored masked), rejects documents that are not a college ID card (ABC / APAAR, marksheets, fee receipts), and checks the institution and the names. A Government ID is never verified automatically: when every check passes it waits here for you (&ldquo;AI passed&rdquo;), and signs of editing send it here too. Re-run a check after an error, approve or reject one document or both (approving what the AI rejected is an override and needs a reason), and every action is logged.</p>
              <div className="ai-key" id="vfAi">
                <div className="ai-key-head"><b>AI check (OpenAI)</b> <span id="aiState" className="muted">Loading…</span>
                  <button className="btn btn-ghost btn-sm super-only" id="aiTest" type="button" style={{ marginLeft: "auto" }}>Test key</button></div>
                <div className="ai-cost" id="aiCost"></div>
                <div id="aiMsg" className="muted" style={{ fontSize: ".8rem" }}></div>
              </div>
              <div id="vfStats" className="stats adm-stats4" style={{ margin: 0 }}></div>
              <Exp k="verify" label="Everyone with their ID status and PRNC Code" />
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
                <button type="button" className="btn btn-primary btn-sm" id="vfBulk" disabled>Approve all AI-passed</button>
                <button type="button" className="btn btn-ghost btn-sm" id="vfRecheck" disabled>Re-check old uploads</button>
              </div>
            </div>
            <div className="toolbar">
              <input id="vfQ" placeholder="Search name, college, event, ref, PRNC code…" />
              <select id="vfStatus">
                <option value="">All</option><option value="approved">Verified</option><option value="rejected">Rejected</option>
                <option value="pending">Pending</option><option value="aipassed">Pending · AI passed</option><option value="error">Verification Error</option>
                <option value="missing">Not uploaded</option><option value="unused">Uploads not used yet</option>
              </select>
              <select id="vfRole">
                <option value="">Everyone</option><option value="CL">CL</option><option value="ACL">ACL</option><option value="PRNC">PRNC</option>
                <option value="Captain">Captains</option><option value="Participant">Participants</option><option value="Player">Players</option>
              </select>
            </div>
            <div className="card tbl-wrap" style={{ padding: 0 }}><table className="data" style={{ minWidth: 1200 }}><thead><tr>
              <th>Name</th><th>Role</th><th>College</th><th>PRNC Code</th><th>Event / Ref</th><th>Status</th><th>Read from the IDs</th><th>Reasons</th><th></th></tr></thead>
              <tbody id="vfRows"></tbody></table></div>
          </section>

          <section className="tab hidden" id="tab-sponsors" style={{ padding: 0 }}>
            <div className="card panel" style={{ marginBottom: 18 }}>
              <h3 style={h3}>Sponsorship enquiries</h3>
              <p className="muted" style={mutedP}>Every enquiry sent from the <b>/sponsors</b> page. Set each one&apos;s status as your team follows it up, and add a note for the team.</p>
              <div id="spStats" className="stats adm-stats4" style={{ margin: 0 }}></div>
            </div>
            <div className="card panel" style={{ marginBottom: 18 }}>
              <h3 style={{ ...h3, fontSize: "1.3rem" }}>Email notification</h3>
              <p className="muted" style={mutedP}>Each new enquiry is emailed (SendGrid) to these addresses. Separate several with commas. <span id="spMailState"></span></p>
              <div className="toolbar" style={{ margin: 0 }}>
                <input id="spNotify" type="text" placeholder="name@atlasuniversity.edu.in" style={{ maxWidth: 460 }} />
                <button className="btn btn-primary btn-sm" id="spNotifySave">Save email</button>
              </div>
            </div>
            <div className="toolbar">
              <input id="spQ" placeholder="Search name, email, phone, company…" />
              <select id="spType"><option value="">All types</option><option value="monetary">Monetary</option><option value="barter">Barter</option><option value="dual">Dual</option></select>
              <select id="spStatus"><option value="">All statuses</option><option value="new">New</option><option value="contacted">Contacted</option><option value="closed">Closed</option></select>
              <button className="btn btn-ghost btn-sm" id="spExport">Export CSV</button>
            </div>
            <div className="card tbl-wrap" style={{ padding: 0 }}><table className="data" style={{ minWidth: 1100 }}><thead><tr>
              <th>Received</th><th>Name</th><th>Company</th><th>Type</th><th style={{ minWidth: 260 }}>Message</th><th>Status</th><th style={{ minWidth: 200 }}>Team note</th><th></th></tr></thead>
              <tbody id="spRows"></tbody></table></div>
          </section>

          <section className="tab hidden" id="tab-access" data-super="1" style={{ padding: 0 }}>
            <div className="card panel" style={{ marginBottom: 18 }}>
              <h3 style={h3}>Add a person</h3>
              <p className="muted" style={mutedP}>Super Admin and Admin sign in with Google at <b>/admin</b>. CL / ACL log in at <b>/rep</b> with their email and the college PIN. Each person gets their role&apos;s tabs, and you can change the tabs for any one person below.</p>
              <form id="userForm" style={{ maxWidth: 860 }}>
                <div className="grid2">
                  <div className="field"><label>Email *</label><input name="email" type="email" required placeholder="name@atlasuniversity.edu.in" /></div>
                  <div className="field"><label>Name</label><input name="name" placeholder="Optional" /></div>
                </div>
                <div className="grid2">
                  <div className="field"><label>Role *</label><select name="role" id="userRole" defaultValue="dept">
                    <option value="super">Super Admin (every tab)</option>
                    <option value="dept">Admin (fest staff)</option>
                    <option value="rep">CL / ACL (college representative)</option>
                  </select></div>
                  <div className="field" id="userCollegeWrap" hidden><label>College *</label><select name="college_id" id="userCollege"></select></div>
                </div>
                <div className="field" id="userRepWrap" hidden><label>Position</label><select name="rep_role" defaultValue="CL">
                  <option value="CL">CL</option><option value="ACL">ACL</option></select></div>
                <div className="muted" id="userDefaultWrap" style={{ fontSize: ".85rem", margin: "0 0 10px" }}>Tabs this role gets: <span id="userDefaultTabs"></span></div>
                <div className="field" id="userTabsWrap" hidden>
                  <label>Tabs this Admin can open <span className="muted" style={{ fontWeight: 400 }}>(click to give or take away)</span></label>
                  <div className="acc-tabs" id="userTabs"></div>
                  <div className="muted" style={{ fontSize: ".76rem", marginTop: 6 }}><a href="#" id="userTabsReset" style={{ color: "var(--cyan)" }}>Back to the default tabs</a></div>
                </div>
                <div id="userErr"></div>
                <button className="btn btn-primary btn-sm" type="submit">Add person</button>
              </form>
            </div>
            <div className="card tbl-wrap" style={{ padding: 0, marginBottom: 18 }}><table className="data" style={{ minWidth: 900 }}><thead><tr>
              <th>Person</th><th>Role</th><th>Tabs they can open (click to give or take away)</th><th>Active</th><th></th></tr></thead>
              <tbody id="userRows"></tbody></table></div>
            <div className="card panel">
              <h3 style={h3}>Admin Department password</h3>
              <p className="muted" style={mutedP}>The Admin Department logs in with this password. It can manage registrations, colleges, events and sports. Anyone with this password gets the Admin tabs (Dashboard, Registrations, Scoring, Check-in, College Records, Colleges, Events). For per-person access, add people above instead.</p>
              <form id="deptPwForm" className="search-me" style={{ margin: 0, maxWidth: 520 }}>
                <input type="password" id="deptPw" placeholder="New password (6+ characters)" minLength={6} required autoComplete="new-password" />
                <button className="btn btn-primary btn-sm" type="submit">Change password</button>
              </form>
            </div>
          </section>

          <section className="tab hidden" id="tab-sheet" data-super="1" style={{ padding: 0 }}>
            <div className="grid2 adm-split">
              <div className="card panel">
                <h3 style={h3}>Google Sheet sync</h3>
                <p className="muted" style={mutedP}>Every registration, score, check-in and delete is pushed to your sheet. <b>Sync all</b> resends everything.</p>
                <div className="field"><label>Apps Script Web App URL</label><input id="sheetUrl" placeholder="https://script.google.com/macros/s/…/exec" /></div>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <button className="btn btn-primary btn-sm" id="sheetSave">Save URL</button>
                  <button className="btn btn-ghost btn-sm" id="sheetSync">Sync all now</button>
                </div>
                <p className="muted" style={{ fontSize: ".85rem", marginTop: 14 }} id="sheetStatus"></p>
              </div>
              <div className="card panel">
                <h3 style={h3}>Your Google Sheet</h3>
                <p className="muted" style={mutedP}>Tabs: Registrations, Dashboard, Scoring, College Records, Colleges, Check-in / QR and Sponsors, updated live by the website.</p>
                <div id="sheetOpenBox" style={{ marginBottom: 14 }}></div>
                <div className="field"><label>Google Sheet link</label><input id="sheetLink" placeholder="https://docs.google.com/spreadsheets/d/…/edit" /></div>
                <button className="btn btn-ghost btn-sm" id="sheetLinkSave">Save link</button>
              </div>
            </div>
            <details className="card panel" style={{ marginTop: 18 }}>
              <summary style={{ cursor: "pointer", fontSize: "1.1rem", color: "#fff", fontWeight: 700 }}>Set up or update the sheet&apos;s script</summary>
              <ol className="rules" style={{ listStyle: "decimal", paddingLeft: 20, marginTop: 12 }}>
                <li>In the Google Sheet: Extensions → Apps Script. Delete the old code, paste the script below, and save (Ctrl + S).</li>
                <li>First time: Deploy → New deployment → Web app. Execute as <b>Me</b>, access <b>Anyone</b>. Authorise, then paste the Web App URL above and press <b>Save URL</b>.</li>
                <li>Updating the script: Deploy → Manage deployments → ✏️ → Version: <b>New version</b> → Deploy (the URL stays the same).</li>
                <li>Press <b>Sync all now</b>.</li>
              </ol>
              <pre className="code" id="appsScript" style={{ marginTop: 14 }}></pre>
              <button className="btn btn-ghost btn-sm" id="copyScript" style={{ marginTop: 10 }}>Copy script</button>
            </details>
          </section>

        </div></main>
      </div>
    </>
  );
}
