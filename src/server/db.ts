/**
 * MySQL connection and schema (port of the database part of the original app.py).
 *
 * Connection settings come from the environment (.env on the server):
 *   DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME,
 *   DB_CONNECTION_LIMIT (default 10), DB_QUEUE_LIMIT (default 0 = no limit), DB_CONNECT_TIMEOUT_MS (default 10000)
 *
 * The tables are created on first use and the standard events are added, exactly like init_db() did.
 */
import mysql, { type Pool, type PoolConnection, type ResultSetHeader, type RowDataPacket } from "mysql2/promise";
import { hashPassword } from "./password";
import { EVENT_CATALOG } from "@/lib/eventCatalog";

export type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Args = (string | number | null | boolean)[];

const g = globalThis as unknown as { __alphaPool?: Pool; __alphaReady?: Promise<void> };

function pool(): Pool {
  if (g.__alphaPool) return g.__alphaPool;
  const need = ["DB_HOST", "DB_USER", "DB_NAME"].filter((k) => !process.env[k]);
  if (need.length) throw new Error(`Database is not configured: set ${need.join(", ")} in .env`);
  g.__alphaPool = mysql.createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME,
    connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 10),
    queueLimit: Number(process.env.DB_QUEUE_LIMIT || 0),
    connectTimeout: Number(process.env.DB_CONNECT_TIMEOUT_MS || 10000),
    waitForConnections: true,
    charset: "utf8mb4",
    decimalNumbers: true, // SUM()/DECIMAL as numbers, like SQLite
    dateStrings: true,
  });
  return g.__alphaPool;
}

/** Waits until the tables exist (runs the setup once per server start). */
export function ready(): Promise<void> {
  if (!g.__alphaReady) {
    g.__alphaReady = initDb().catch((e) => { g.__alphaReady = undefined; throw e; });
  }
  return g.__alphaReady;
}

export async function q(sql: string, args: Args = []): Promise<Row[]> {
  await ready();
  const [rows] = await pool().query<RowDataPacket[]>(sql, args);
  return rows as Row[];
}

export async function one(sql: string, args: Args = []): Promise<Row | null> {
  const rows = await q(sql, args);
  return rows[0] ?? null;
}

/** INSERT/UPDATE/DELETE. Returns the new row id (inserts) and the number of rows changed. */
export async function run(sql: string, args: Args = []): Promise<{ id: number; changed: number }> {
  await ready();
  const [res] = await pool().query<ResultSetHeader>(sql, args);
  return { id: res.insertId, changed: res.affectedRows };
}

export async function getSetting(k: string, dflt = ""): Promise<string> {
  const r = await one("SELECT value FROM alpha_settings WHERE `key`=?", [k]);
  return r ? String(r.value ?? "") : dflt;
}

export async function setSetting(k: string, v: string) {
  await run("INSERT INTO alpha_settings (`key`, value) VALUES (?, ?) ON DUPLICATE KEY UPDATE value=VALUES(value)", [k, v]);
}

/** "YYYY-MM-DD HH:MM:SS" in India time, the same text format the original stored. */
export function nowIso() {
  const p = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date());
  const v = (t: string) => p.find((x) => x.type === t)!.value;
  return `${v("year")}-${v("month")}-${v("day")} ${v("hour")}:${v("minute")}:${v("second")}`;
}

// ------------------------------------------------------------------ schema
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS alpha_events (
    id INT AUTO_INCREMENT PRIMARY KEY, slug VARCHAR(120) NOT NULL UNIQUE, name VARCHAR(255) NOT NULL,
    category VARCHAR(120) DEFAULT 'Sports', kind VARCHAR(20) NOT NULL,
    team_min INT DEFAULT 1, team_max INT DEFAULT 1, description TEXT,
    venue VARCHAR(300) DEFAULT '', event_date VARCHAR(300) DEFAULT '', capacity INT DEFAULT 0,
    reg_open TINYINT DEFAULT 1, status VARCHAR(40) DEFAULT 'upcoming', sort INT DEFAULT 0,
    group_name VARCHAR(120) DEFAULT '', reg_status VARCHAR(20) DEFAULT 'coming_soon', archived TINYINT DEFAULT 0,
    gender VARCHAR(10) DEFAULT 'open', one_per_college TINYINT DEFAULT 0, rules TEXT NULL, rules_edited TINYINT DEFAULT 0, details_edited TINYINT DEFAULT 0,
    CHECK (kind IN ('individual','team','pair'))
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS alpha_colleges (
    id INT AUTO_INCREMENT PRIMARY KEY, code VARCHAR(40) NOT NULL UNIQUE, name VARCHAR(255) NOT NULL,
    cl_name VARCHAR(255) DEFAULT '', cl_email VARCHAR(255) DEFAULT '', cl_phone VARCHAR(40) DEFAULT '',
    acl_name VARCHAR(255) DEFAULT '', acl_email VARCHAR(255) DEFAULT '', acl_phone VARCHAR(40) DEFAULT '',
    cl_pin_hash VARCHAR(255) DEFAULT '', acl_pin_hash VARCHAR(255) DEFAULT '', active TINYINT DEFAULT 1,
    created_at VARCHAR(32), college_pin_hash VARCHAR(255) DEFAULT '', college_pin_plain VARCHAR(16) DEFAULT '',
    pin_set_at VARCHAR(32) DEFAULT '',
    INDEX (cl_email), INDEX (acl_email)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS alpha_registrations (
    id INT AUTO_INCREMENT PRIMARY KEY, ref VARCHAR(20) NOT NULL UNIQUE, token VARCHAR(64) NOT NULL UNIQUE,
    event_id INT NOT NULL, college_id INT NULL, registered_by VARCHAR(255) DEFAULT '',
    name VARCHAR(255) NOT NULL, email VARCHAR(255) NOT NULL, phone VARCHAR(40) DEFAULT '', college VARCHAR(255) DEFAULT '',
    dept_year VARCHAR(120) DEFAULT '', team_name VARCHAR(255) DEFAULT '', members MEDIUMTEXT,
    points DOUBLE NULL, checked_in_at VARCHAR(32) NULL, created_at VARCHAR(32) NOT NULL, gender VARCHAR(2) DEFAULT '',
    INDEX (email), INDEX (college_id),
    CONSTRAINT fk_alpha_reg_event FOREIGN KEY (event_id) REFERENCES alpha_events(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS alpha_outbox (
    id INT AUTO_INCREMENT PRIMARY KEY, registration_id INT, channel VARCHAR(20), to_addr VARCHAR(255),
    status VARCHAR(255), detail TEXT, created_at VARCHAR(32), sent_at VARCHAR(32),
    INDEX (registration_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  "CREATE TABLE IF NOT EXISTS alpha_settings (`key` VARCHAR(120) PRIMARY KEY, value MEDIUMTEXT) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
  `CREATE TABLE IF NOT EXISTS alpha_paragraphs (
    id INT AUTO_INCREMENT PRIMARY KEY, section VARCHAR(40) NOT NULL, body TEXT NOT NULL,
    position INT DEFAULT 0, created_at VARCHAR(32)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS alpha_sponsor_enquiries (
    id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(255) NOT NULL, email VARCHAR(255) NOT NULL,
    phone VARCHAR(40) NOT NULL, company VARCHAR(255) NOT NULL, sponsor_type VARCHAR(20) NOT NULL, message TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'new', note TEXT NULL, notify_status VARCHAR(255) DEFAULT '',
    ip VARCHAR(64) DEFAULT '', created_at VARCHAR(32) NOT NULL, updated_at VARCHAR(32) NULL,
    INDEX (status), INDEX (created_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  // PRNC: independent individual registrations (any number per college), each with its own PRNC Code, created only
  // after registering. Logs in with email + code. Not linked to a college record or its CL / ACL: college_name is
  // information only (college_id is left from the old one-PRNC-per-college system and is no longer used).
  `CREATE TABLE IF NOT EXISTS alpha_prnc (
    id INT AUTO_INCREMENT PRIMARY KEY, college_id INT NULL, code VARCHAR(30) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL, email VARCHAR(190) NOT NULL UNIQUE, phone VARCHAR(40) NOT NULL, city VARCHAR(120) DEFAULT '',
    active TINYINT NOT NULL DEFAULT 1, code_mail VARCHAR(255) DEFAULT '', submitted_at VARCHAR(32) NULL,
    created_at VARCHAR(32) NOT NULL, updated_at VARCHAR(32) NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  // Entries a PRNC has filled in but not submitted yet (the review list). Final submit turns them into registrations.
  `CREATE TABLE IF NOT EXISTS alpha_prnc_drafts (
    id INT AUTO_INCREMENT PRIMARY KEY, prnc_id INT NOT NULL, event_id INT NOT NULL, data MEDIUMTEXT NOT NULL,
    created_at VARCHAR(32) NOT NULL, updated_at VARCHAR(32) NULL,
    INDEX (prnc_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS alpha_admin_users (
    id INT AUTO_INCREMENT PRIMARY KEY, email VARCHAR(190) NOT NULL UNIQUE, name VARCHAR(255) DEFAULT '',
    role VARCHAR(10) NOT NULL DEFAULT 'super', active TINYINT NOT NULL DEFAULT 1,
    tabs TEXT NULL, college_id INT NULL, rep_role VARCHAR(5) DEFAULT '',
    created_at VARCHAR(32), last_login_at VARCHAR(32)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  // ID verification: one row per upload of a Government ID + University ID (see src/server/idcheck.ts)
  `CREATE TABLE IF NOT EXISTS alpha_id_checks (
    id INT AUTO_INCREMENT PRIMARY KEY, token VARCHAR(40) NOT NULL UNIQUE, name VARCHAR(255) NOT NULL,
    context VARCHAR(40) DEFAULT '', college VARCHAR(255) DEFAULT '', status VARCHAR(12) NOT NULL, ai_status VARCHAR(12) DEFAULT '',
    reasons TEXT NULL, result MEDIUMTEXT NULL, gov_file VARCHAR(120) DEFAULT '', uni_file VARCHAR(120) DEFAULT '',
    gov_type VARCHAR(60) DEFAULT '', uni_type VARCHAR(60) DEFAULT '', stored VARCHAR(8) DEFAULT 'local', ip VARCHAR(64) DEFAULT '',
    reviewed_by VARCHAR(190) DEFAULT '', reviewed_at VARCHAR(32) NULL, review_note TEXT NULL, created_at VARCHAR(32) NOT NULL,
    INDEX (status)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  // ID verification audit trail: every status change of a check (automatic result, admin review, override, re-run)
  `CREATE TABLE IF NOT EXISTS alpha_id_check_log (
    id INT AUTO_INCREMENT PRIMARY KEY, check_id INT NOT NULL, at VARCHAR(32) NOT NULL, by_who VARCHAR(190) DEFAULT '',
    action VARCHAR(40) NOT NULL, from_status VARCHAR(40) DEFAULT '', to_status VARCHAR(40) DEFAULT '', note TEXT NULL,
    INDEX (check_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
];

/** The first Super Admin, added once when the admin_users table is empty. Sign-in is with Google. */
const FIRST_SUPER_ADMIN = "faizan.shaikh@atlasuniversity.edu.in";


/**
 * Tables used to have no prefix (events, registrations, ...). A database shared with another project can hold
 * tables of the same name that are not ALPHA's, so every table is now alpha_<name>. Once, when an alpha_ table is
 * still empty, the rows of the old table are copied into it, but only when the old table has every column of the
 * new one (so it really was ALPHA's). Old tables are never changed or dropped.
 */
const PREFIXED = ["events", "colleges", "registrations", "outbox", "settings", "paragraphs", "admin_users"];
const LATER_COLUMNS = ["gender", "one_per_college", "rules", "rules_edited", "details_edited"];
async function copyUnprefixedTables(c: PoolConnection) {
  const [done] = await c.query<RowDataPacket[]>("SELECT 1 FROM alpha_settings WHERE `key`='copied_unprefixed_tables'");
  if (done.length) return;
  await c.query("SET FOREIGN_KEY_CHECKS=0");
  try {
    for (const t of PREFIXED) {
      try {
        const [rows] = await c.query<RowDataPacket[]>(`SELECT 1 FROM \`alpha_${t}\` LIMIT 1`);
        if (rows.length) continue;
        const [old] = await c.query<RowDataPacket[]>(
          "SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=?", [t]);
        if (!old.length) continue;
        const cols = async (name: string) => (await c.query<RowDataPacket[]>(
          "SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=?", [name]))[0]
          .map((r) => String(r.COLUMN_NAME));
        // columns added after the rename are not in the old tables: they keep their defaults
        const have = new Set(await cols(t));
        const want = (await cols(`alpha_${t}`)).filter((col) => have.has(col) || !LATER_COLUMNS.includes(col));
        if (!want.every((col) => have.has(col))) { console.log(`[alpha] ${t}: not ALPHA's table, not copied`); continue; }
        const list = want.map((col) => `\`${col}\``).join(", ");
        const [r] = await c.query<ResultSetHeader>(`INSERT IGNORE INTO \`alpha_${t}\` (${list}) SELECT ${list} FROM \`${t}\``);
        console.log(`[alpha] copied ${r.affectedRows} rows from ${t} to alpha_${t}`);
      } catch (e) {
        console.error(`[alpha] could not copy ${t} to alpha_${t}:`, (e as Error).message);
      }
    }
  } finally {
    await c.query("SET FOREIGN_KEY_CHECKS=1");
  }
  await c.query("INSERT IGNORE INTO alpha_settings (`key`, value) VALUES ('copied_unprefixed_tables', ?)", [nowIso()]);
}

/**
 * The events and their defaults live in src/lib/eventCatalog.ts. Each start-up writes the list into alpha_events,
 * keeping the status the admin set and any details or rules the admin edited. Events that are not in the list (and not CL Meet) are removed;
 * one that already has registrations is archived instead, so no registration is ever lost.
 */
async function syncCatalog(c: PoolConnection) {
  for (const [i, e] of EVENT_CATALOG.entries()) {
    const cat = e.group === "Indoor Sports" ? "Indoor" : "Outdoor";
    const vals = [e.name, cat, e.kind, e.team_min, e.team_max, e.sport, e.capacity, e.group, i, e.gender, e.one_per_college ? 1 : 0, e.rules];
    const [row] = await c.query<RowDataPacket[]>("SELECT id FROM alpha_events WHERE slug=?", [e.slug]);
    if (row.length) {
      // fields the admin edited are kept (details_edited: name, sport, category, type, team size, cap; rules_edited: rules)
      const keepIf = (col: string) => `${col}=IF(details_edited=1, ${col}, ?)`;
      await c.query(`UPDATE alpha_events SET ${["name", "category", "kind", "team_min", "team_max", "description", "capacity", "group_name"].map(keepIf).join(", ")},
        sort=?, gender=?, one_per_college=?, rules=IF(rules_edited=1, rules, ?), archived=0 WHERE id=?`, [...vals, row[0].id]);
    } else {
      await c.query(`INSERT INTO alpha_events (name,category,kind,team_min,team_max,description,capacity,group_name,sort,gender,one_per_college,rules,slug,reg_status,reg_open,archived)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,0)`, [...vals, e.slug, e.start || "coming_soon"]);
    }
  }
  const keep = [...EVENT_CATALOG.map((e) => e.slug), "cl-meet"];
  const [gone] = await c.query<RowDataPacket[]>(
    `SELECT e.id, e.slug, (SELECT COUNT(*) FROM alpha_registrations r WHERE r.event_id=e.id) n FROM alpha_events e
     WHERE e.slug NOT IN (${keep.map(() => "?").join(",")}) AND e.archived=0`, keep);
  for (const g of gone) {
    if (Number(g.n)) {
      await c.query("UPDATE alpha_events SET archived=1, reg_open=0, reg_status='closed' WHERE id=?", [g.id]);
      console.log(`[alpha] event ${g.slug} is not in the event list: archived (it has ${g.n} registrations)`);
    } else {
      await c.query("DELETE FROM alpha_events WHERE id=?", [g.id]);
      console.log(`[alpha] event ${g.slug} is not in the event list: removed`);
    }
  }
}

/** PRNC Codes are digits (3 digits for the first ones, 4 digits since every member has their own). Codes in the old
 *  ALPHA-XXX-1234 form are replaced once by a free 3-digit code. */
async function threeDigitPrncCodes(c: PoolConnection) {
  const [rows] = await c.query<RowDataPacket[]>("SELECT id, code FROM alpha_prnc ORDER BY id");
  const used = new Set(rows.map((r) => String(r.code)).filter((x) => /^\d{3,4}$/.test(x)));
  for (const r of rows) {
    if (/^\d{3,4}$/.test(String(r.code))) continue;
    const free = Array.from({ length: 1000 }, (_, i) => String(i).padStart(3, "0")).filter((x) => !used.has(x));
    if (!free.length) { console.error("[alpha] no free 3-digit PRNC Code left"); return; }
    const code = free[Math.floor(Math.random() * free.length)];
    used.add(code);
    await c.query("UPDATE alpha_prnc SET code=?, updated_at=? WHERE id=?", [code, nowIso(), r.id]);
    console.log(`[alpha] PRNC ${r.id}: code ${r.code} changed to ${code}`);
  }
}

/** A free PRNC Code: 4 digits, picked at random among the unused ones. */
export async function freePrncCode(c?: PoolConnection) {
  const [rows] = await (c || pool()).query<RowDataPacket[]>("SELECT code FROM alpha_prnc");
  const used = new Set(rows.map((r) => String(r.code)));
  const free: string[] = [];
  for (let i = 0; i < 10000; i++) { const x = String(i).padStart(4, "0"); if (!used.has(x)) free.push(x); }
  if (!free.length) throw new Error("No PRNC Code is free");
  return free[Math.floor(Math.random() * free.length)];
}

/**
 * Once: PRNC becomes an independent system of individual registrations.
 * - The one-PRNC-per-college rule is removed from the table (college_id is no longer unique, and no longer used:
 *   the college name is kept as information in college_name).
 * - Entries that a college's PRNC submitted (registered_by "PRNC · …") move out of the college: each entry's
 *   participant / captain gets their own PRNC record and code (an existing PRNC with the same email is reused),
 *   the entry is marked source='prnc' with that prnc_id, and its college_id is cleared, so CL / ACL no longer see it.
 *   Nothing is deleted and existing codes are kept. New codes are not emailed here: the admin sends them from the PRNC tab.
 */
async function splitPrnc(c: PoolConnection) {
  const [done] = await c.query<RowDataPacket[]>("SELECT 1 FROM alpha_settings WHERE `key`='prnc_split_v1'");
  if (done.length) return;
  const [idx] = await c.query<RowDataPacket[]>(
    "SELECT DISTINCT INDEX_NAME FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='alpha_prnc' AND COLUMN_NAME='college_id' AND NON_UNIQUE=0");
  for (const i of idx) await c.query(`ALTER TABLE alpha_prnc DROP INDEX \`${i.INDEX_NAME}\``);
  await c.query("ALTER TABLE alpha_prnc MODIFY college_id INT NULL");
  const [ri] = await c.query<RowDataPacket[]>(
    "SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='alpha_registrations' AND COLUMN_NAME='prnc_id'");
  if (!ri.length) await c.query("ALTER TABLE alpha_registrations ADD INDEX (prnc_id)");
  await c.query("UPDATE alpha_prnc p JOIN alpha_colleges c ON c.id = p.college_id SET p.college_name = c.name WHERE p.college_name = '' OR p.college_name IS NULL");

  const [coords] = await c.query<RowDataPacket[]>("SELECT * FROM alpha_prnc WHERE college_id IS NOT NULL");
  const byCollege = new Map(coords.map((p) => [p.college_id, p]));
  const [regs] = await c.query<RowDataPacket[]>(
    "SELECT * FROM alpha_registrations WHERE registered_by LIKE 'PRNC%' AND (source IS NULL OR source='contingent') AND prnc_id IS NULL");
  let moved = 0, created = 0;
  for (const r of regs) {
    const coord = byCollege.get(r.college_id);
    const email = String(r.email || "").toLowerCase();
    const [have] = await c.query<RowDataPacket[]>("SELECT id FROM alpha_prnc WHERE email=?", [email]);
    let pid: number;
    if (have.length) pid = have[0].id;
    else {
      const code = await freePrncCode(c);
      const [ins] = await c.query<ResultSetHeader>(`INSERT INTO alpha_prnc (college_id,code,name,email,phone,city,active,created_at,id_check,college_name,added_by)
        VALUES (NULL,?,?,?,?,?,1,?,?,?,?)`, [code, r.name, email, r.phone || "", coord?.city || "", r.created_at || nowIso(), r.id_check || "",
        r.college || coord?.college_name || "", coord?.id ?? null]);
      pid = ins.insertId; created++;
    }
    await c.query("UPDATE alpha_registrations SET source='prnc', prnc_id=?, college_id=NULL WHERE id=?", [pid, r.id]);
    moved++;
  }
  await c.query("UPDATE alpha_prnc SET college_id=NULL");
  await c.query("INSERT INTO alpha_settings (`key`, value) VALUES ('prnc_split_v1', ?)", [`${nowIso()} - ${moved} entries moved, ${created} PRNC records created`]);
  if (moved) console.log(`[alpha] PRNC split: ${moved} entries moved out of their colleges, ${created} PRNC records created`);
}

/**
 * Once: ID checks approved by the old rules (before per-document results) went through with looser checks, so they
 * go back to Pending until they are checked again (Admin → Verification → "Re-check old uploads"). Pending still lets
 * the person take part; checks the fest office reviewed by hand keep their result.
 */
async function reopenOldIdChecks(c: PoolConnection) {
  const [done] = await c.query<RowDataPacket[]>("SELECT 1 FROM alpha_settings WHERE `key`='idcheck_reopen_v1'");
  if (done.length) return;
  const [rows] = await c.query<RowDataPacket[]>(
    "SELECT id FROM alpha_id_checks WHERE status='approved' AND (detail IS NULL OR detail='') AND (reviewed_at IS NULL OR reviewed_at='')");
  for (const r of rows) {
    await c.query("UPDATE alpha_id_checks SET status='pending', gov_status='pending', uni_status='pending' WHERE id=?", [r.id]);
    await c.query("INSERT INTO alpha_id_check_log (check_id, at, by_who, action, from_status, to_status, note) VALUES (?,?,?,?,?,?,?)",
      [r.id, nowIso(), "system", "reopened", "approved", "pending", "approved under the old rules; needs a re-check"]);
  }
  await c.query("INSERT INTO alpha_settings (`key`, value) VALUES ('idcheck_reopen_v1', ?) ON DUPLICATE KEY UPDATE value=VALUES(value)",
    [`${nowIso()} - ${rows.length} checks set back to pending`]);
  if (rows.length) console.log(`[alpha] ${rows.length} ID checks approved under the old rules set back to Pending`);
}

/**
 * Once: the ID-number hashes stored so far could come from a masked Aadhaar ("XXXXXXXX1606") or a number every
 * student of a college shares on the card, and then matched unrelated people (a regular student was taken for her
 * college's CL). They are cleared; new checks store a hash only for a complete Government ID number.
 */
async function clearWeakIdHashes(c: PoolConnection) {
  const [done] = await c.query<RowDataPacket[]>("SELECT 1 FROM alpha_settings WHERE `key`='idhash_reset_v1'");
  if (done.length) return;
  const [res] = await c.query<ResultSetHeader>("UPDATE alpha_id_checks SET gov_hash='', uni_hash='' WHERE gov_hash<>'' OR uni_hash<>''");
  await c.query("INSERT INTO alpha_settings (`key`, value) VALUES ('idhash_reset_v1', ?) ON DUPLICATE KEY UPDATE value=VALUES(value)",
    [`${nowIso()} - ${res.affectedRows} checks cleared`]);
}

async function initDb() {
  const c: PoolConnection = await pool().getConnection();
  try {
    for (const s of SCHEMA) await c.query(s);
    await copyUnprefixedTables(c);
    const has = async (k: string) => {
      const [r] = await c.query<RowDataPacket[]>("SELECT 1 FROM alpha_settings WHERE `key`=?", [k]);
      return r.length > 0;
    };
    if (!(await has("dept_password_hash"))) {
      await c.query("INSERT INTO alpha_settings (`key`, value) VALUES ('dept_password_hash', ?)",
        [await hashPassword(process.env.ALPHA_DEPT_PASSWORD || "dept@alpha")]);
    }
    // Columns added after the first release (tables created earlier don't have them yet).
    const added: [string, string, string][] = [
      ["alpha_admin_users", "tabs", "TEXT NULL"], ["alpha_admin_users", "college_id", "INT NULL"],
      ["alpha_admin_users", "rep_role", "VARCHAR(5) DEFAULT ''"],
      // event settings set in the admin: who may play, one entry per college, rules
      ["alpha_events", "gender", "VARCHAR(10) DEFAULT 'open'"], ["alpha_events", "one_per_college", "TINYINT DEFAULT 0"],
      ["alpha_events", "rules", "TEXT NULL"],
      // 1 once the admin edits an event's rules: start-up then keeps them instead of the brochure's
      ["alpha_events", "rules_edited", "TINYINT DEFAULT 0"], ["alpha_events", "details_edited", "TINYINT DEFAULT 0"], ["alpha_registrations", "gender", "VARCHAR(2) DEFAULT ''"],
      // ID verification tokens (alpha_id_checks.token) of the participant, the CL / ACL and the PRNC
      ["alpha_registrations", "id_check", "VARCHAR(40) DEFAULT ''"], ["alpha_colleges", "cl_id_check", "VARCHAR(40) DEFAULT ''"],
      ["alpha_colleges", "acl_id_check", "VARCHAR(40) DEFAULT ''"], ["alpha_prnc", "id_check", "VARCHAR(40) DEFAULT ''"],
      // what each AI ID check cost (OpenAI model, tokens in / out, US$)
      ["alpha_id_checks", "ai_model", "VARCHAR(60) DEFAULT ''"], ["alpha_id_checks", "ai_in", "INT DEFAULT 0"],
      ["alpha_id_checks", "ai_out", "INT DEFAULT 0"], ["alpha_id_checks", "ai_cost", "DECIMAL(12,6) DEFAULT 0"],
      // ID check v2: each document has its own status; date of birth; hashed ID numbers (repeat use, CL/ACL match);
      // the earlier attempt this one replaces; per-document detail for the admin
      ["alpha_id_checks", "dob", "VARCHAR(10) DEFAULT ''"], ["alpha_id_checks", "gov_status", "VARCHAR(14) DEFAULT ''"],
      ["alpha_id_checks", "uni_status", "VARCHAR(14) DEFAULT ''"], ["alpha_id_checks", "gov_hash", "VARCHAR(64) DEFAULT ''"],
      ["alpha_id_checks", "uni_hash", "VARCHAR(64) DEFAULT ''"], ["alpha_id_checks", "prev_token", "VARCHAR(40) DEFAULT ''"],
      ["alpha_id_checks", "detail", "MEDIUMTEXT NULL"], ["alpha_id_checks", "email", "VARCHAR(190) DEFAULT ''"],
      // PRNC: independent individuals. college_name (information only), who added them (team captain's PRNC id)
      ["alpha_prnc", "college_name", "VARCHAR(255) DEFAULT ''"], ["alpha_prnc", "added_by", "INT NULL"],
      // event entries: contingent (CL / ACL / admin, under a college) or prnc (a PRNC member, no college link)
      ["alpha_registrations", "source", "VARCHAR(12) DEFAULT 'contingent'"], ["alpha_registrations", "prnc_id", "INT NULL"],
    ];
    for (const [table, col, def] of added) {
      const [have] = await c.query<RowDataPacket[]>(
        "SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME=?", [table, col]);
      if (!have.length) await c.query(`ALTER TABLE \`${table}\` ADD COLUMN ${col} ${def}`);
    }
    await syncCatalog(c);
    await threeDigitPrncCodes(c);
    await splitPrnc(c);
    await reopenOldIdChecks(c);
    await clearWeakIdHashes(c);
    // the AI key now lives only in AI_API_KEY (.env): forget the key once pasted in the admin panel
    await c.query("DELETE FROM alpha_settings WHERE `key` IN ('ai_api_key','ai_model')");
    const [admins] = await c.query<RowDataPacket[]>("SELECT 1 FROM alpha_admin_users LIMIT 1");
    if (!admins.length) {
      await c.query("INSERT INTO alpha_admin_users (email, role, active, created_at) VALUES (?, 'super', 1, ?)", [FIRST_SUPER_ADMIN, nowIso()]);
    }
    const [cl] = await c.query<RowDataPacket[]>("SELECT 1 FROM alpha_events WHERE slug='cl-meet'");
    if (!cl.length) {
      await c.query(`INSERT INTO alpha_events (slug,name,category,kind,team_min,team_max,description,capacity,group_name,reg_status,reg_open,sort,archived)
                     VALUES ('cl-meet','CL Meet','Pre-Fest Meet','pair',2,2,'',0,'Pre-Fest','coming_soon',0,100,0)`);
    }
  } finally {
    c.release();
  }
}
