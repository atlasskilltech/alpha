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
    gender VARCHAR(10) DEFAULT 'open', one_per_college TINYINT DEFAULT 0, rules TEXT NULL,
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
  // PRNC: one per college. Registers on /prnc, gets its PRNC Code only after registering, logs in with email + code.
  `CREATE TABLE IF NOT EXISTS alpha_prnc (
    id INT AUTO_INCREMENT PRIMARY KEY, college_id INT NOT NULL UNIQUE, code VARCHAR(30) NOT NULL UNIQUE,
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
];

/** The first Super Admin, added once when the admin_users table is empty. Sign-in is with Google. */
const FIRST_SUPER_ADMIN = "faizan.shaikh@atlasuniversity.edu.in";

// slug, name, category, kind, team_min, team_max, group  (descriptions are added later by the organisers)
export const SEED_EVENTS: [string, string, string, string, number, number, string][] = [
  ["table-tennis", "Table Tennis", "Indoor", "individual", 1, 1, "Indoor Sports"],
  ["f1-simulator", "F1 Simulator", "Indoor", "individual", 1, 1, "Indoor Sports"],
  ["fifa", "FIFA", "Indoor", "individual", 1, 1, "Indoor Sports"],
  ["valorant", "Valorant", "Indoor", "team", 5, 6, "Indoor Sports"],
  ["bgmi", "BGMI", "Indoor", "team", 4, 5, "Indoor Sports"],
  ["pool", "Pool", "Indoor", "individual", 1, 1, "Indoor Sports"],
  ["laser-tag", "Laser Tag", "Indoor", "team", 4, 6, "Indoor Sports"],
  ["vr-arcade", "VR Arcade", "Indoor", "individual", 1, 1, "Indoor Sports"],
  ["football", "Football", "Outdoor", "team", 7, 11, "Outdoor Sports"],
  ["cricket", "Cricket", "Outdoor", "team", 11, 15, "Outdoor Sports"],
  ["pickleball", "Pickleball", "Outdoor", "team", 2, 2, "Outdoor Sports"],
  ["basketball", "Basketball", "Outdoor", "team", 5, 7, "Outdoor Sports"],
  ["badminton", "Badminton", "Outdoor", "individual", 1, 1, "Outdoor Sports"],
  ["1v1", "1v1", "Outdoor", "individual", 1, 1, "Outdoor Sports"],
  ["spikeball", "Spikeball", "Outdoor", "team", 2, 2, "Outdoor Sports"],
];

/**
 * Tables used to have no prefix (events, registrations, ...). A database shared with another project can hold
 * tables of the same name that are not ALPHA's, so every table is now alpha_<name>. Once, when an alpha_ table is
 * still empty, the rows of the old table are copied into it, but only when the old table has every column of the
 * new one (so it really was ALPHA's). Old tables are never changed or dropped.
 */
const PREFIXED = ["events", "colleges", "registrations", "outbox", "settings", "paragraphs", "admin_users"];
const LATER_COLUMNS = ["gender", "one_per_college", "rules"];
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
    // The standard events: existing ones keep their settings, only grouping and order are refreshed.
    for (const [i, [slug, name, category, kind, tmin, tmax, group]] of SEED_EVENTS.entries()) {
      const [row] = await c.query<RowDataPacket[]>("SELECT id FROM alpha_events WHERE slug=?", [slug]);
      if (row.length) {
        await c.query("UPDATE alpha_events SET group_name=?, sort=?, archived=0 WHERE id=?", [group, i, row[0].id]);
      } else {
        await c.query(`INSERT INTO alpha_events (slug,name,category,kind,team_min,team_max,description,group_name,reg_status,reg_open,sort,archived)
                       VALUES (?,?,?,?,?,?,'',?, 'coming_soon', 0, ?, 0)`, [slug, name, category, kind, tmin, tmax, group, i]);
      }
    }
    // Columns added after the first release (tables created earlier don't have them yet).
    const added: [string, string, string][] = [
      ["alpha_admin_users", "tabs", "TEXT NULL"], ["alpha_admin_users", "college_id", "INT NULL"],
      ["alpha_admin_users", "rep_role", "VARCHAR(5) DEFAULT ''"],
      // event settings set in the admin: who may play, one entry per college, rules
      ["alpha_events", "gender", "VARCHAR(10) DEFAULT 'open'"], ["alpha_events", "one_per_college", "TINYINT DEFAULT 0"],
      ["alpha_events", "rules", "TEXT NULL"], ["alpha_registrations", "gender", "VARCHAR(2) DEFAULT ''"],
    ];
    for (const [table, col, def] of added) {
      const [have] = await c.query<RowDataPacket[]>(
        "SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME=?", [table, col]);
      if (!have.length) await c.query(`ALTER TABLE \`${table}\` ADD COLUMN ${col} ${def}`);
    }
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
