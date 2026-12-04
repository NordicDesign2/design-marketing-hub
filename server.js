/*
 * Design & Marketing Hub – server for Railway
 * Express + SQLite (built into Node 22). Logins with roles; every change is
 * written to an audit log on the server, signed with the signed-in person.
 */
const express = require("express");
const crypto = require("node:crypto");
const path = require("node:path");
const fs = require("node:fs");
const { DatabaseSync } = require("node:sqlite");

const PORT = process.env.PORT || 3000;
const SECRET = process.env.SESSION_SECRET;
const PROD = process.env.NODE_ENV === "production" || !!process.env.RAILWAY_ENVIRONMENT;
if (!SECRET || SECRET.length < 32) {
  if (PROD) {
    console.error("Set SESSION_SECRET (at least 32 random characters) in Railway variables.");
    process.exit(1);
  }
  console.warn("SESSION_SECRET not set – using a temporary one (sign-ins reset on restart).");
}
const KEY = SECRET || crypto.randomBytes(32).toString("hex");
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, "data");
fs.mkdirSync(DATA_DIR, { recursive: true });

/* ── Database ─────────────────────────────────────── */
const db = new DatabaseSync(path.join(DATA_DIR, "hub.sqlite"));
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
    role TEXT NOT NULL, pass TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1, created_at TEXT);
  CREATE TABLE IF NOT EXISTS docs (col TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL,
    created_at TEXT, created_by TEXT, updated_at TEXT, updated_by TEXT, PRIMARY KEY (col, id));
  CREATE TABLE IF NOT EXISTS activity (id TEXT PRIMARY KEY, entity TEXT, entity_id TEXT, label TEXT,
    action TEXT, changes TEXT, text TEXT, by TEXT, at TEXT);
  CREATE INDEX IF NOT EXISTS activity_entity ON activity(entity_id);
  CREATE INDEX IF NOT EXISTS activity_at ON activity(at);
`);

const COLS = [
  "tasks",
  "requests",
  "print",
  "stock",
  "resources",
  "social",
  "events",
  "quotes",
  "labels",
  "matfiles",
  "newcodes",
  "audits",
  "auditcounts",
  "translations",
  "glossary",
  "testdocs",
  "links",
  "speakers",
];
const ROLES = ["admin", "design", "marketing", "team", "sales", "warehouse", "translator"];
const uid = () => Date.now().toString(36) + crypto.randomBytes(4).toString("hex");
const now = () => new Date().toISOString();

// Set-your-own-password links (added later, so add the columns if missing)
for (const c of ["invite_hash TEXT", "invite_expires TEXT"]) {
  try {
    db.exec("ALTER TABLE users ADD COLUMN " + c);
  } catch (e) {}
}
const INVITE_DAYS = 14;
// The hub owner (the ADMIN_EMAIL account) is the only person who can change someone's team
const isOwner = u => !!u && !!process.env.ADMIN_EMAIL && u.email === process.env.ADMIN_EMAIL.toLowerCase().trim();
const meOut = u => ({ id: u.id, name: u.name, role: u.role, owner: isOwner(u) });
const sha = t => crypto.createHash("sha256").update(String(t)).digest("hex");
function newInvite(userId) {
  const token = crypto.randomBytes(24).toString("base64url");
  db.prepare("UPDATE users SET invite_hash = ?, invite_expires = ? WHERE id = ?").run(
    sha(token),
    new Date(Date.now() + INVITE_DAYS * 864e5).toISOString(),
    userId
  );
  return token;
}
const inviteUser = token => {
  if (!token || String(token).length < 20) return null;
  const u = db.prepare("SELECT * FROM users WHERE invite_hash = ?").get(sha(token));
  return u && u.active && u.invite_expires > now() ? u : null;
};

/* ── Passwords (scrypt, no native modules) ────────── */
function hash(pw) {
  const salt = crypto.randomBytes(16);
  return "s1$" + salt.toString("hex") + "$" + crypto.scryptSync(pw, salt, 64).toString("hex");
}
function verify(pw, stored) {
  const [, s, h] = String(stored).split("$");
  if (!s || !h) return false;
  const got = crypto.scryptSync(pw, Buffer.from(s, "hex"), 64);
  return crypto.timingSafeEqual(got, Buffer.from(h, "hex"));
}

// First admin from Railway variables
if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
  const email = process.env.ADMIN_EMAIL.toLowerCase().trim();
  if (!db.prepare("SELECT id FROM users WHERE email = ?").get(email)) {
    db.prepare("INSERT INTO users (id,name,email,role,pass,active,created_at) VALUES (?,?,?,?,?,1,?)").run(
      uid(),
      process.env.ADMIN_NAME || "Admin",
      email,
      "admin",
      hash(process.env.ADMIN_PASSWORD),
      now()
    );
    console.log("Created admin user", email);
  }
}

/* ── Sessions: signed cookie ──────────────────────── */
const sign = v => crypto.createHmac("sha256", KEY).update(v).digest("base64url");
function setSession(res, userId) {
  const body = Buffer.from(JSON.stringify({ u: userId, e: Date.now() + 1000 * 60 * 60 * 24 * 14 })).toString("base64url");
  res.cookie("hub", body + "." + sign(body), { httpOnly: true, sameSite: "lax", secure: PROD, maxAge: 1000 * 60 * 60 * 24 * 14 });
}
function readSession(req) {
  const raw = (req.headers.cookie || "").split(/;\s*/).find(c => c.startsWith("hub="));
  if (!raw) return null;
  const [body, sig] = raw.slice(4).split(".");
  if (!body || !sig) return null;
  const a = Buffer.from(sign(body)),
    b = Buffer.from(sig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const s = JSON.parse(Buffer.from(body, "base64url").toString());
    if (s.e < Date.now()) return null;
    return db.prepare("SELECT id,name,email,role,active FROM users WHERE id = ?").get(s.u) || null;
  } catch (e) {
    return null;
  }
}

/* ── Permissions ──────────────────────────────────── */
// what each role may do with each collection
const CAN = {
  admin: { read: COLS, write: COLS },
  team: { read: COLS, write: COLS },
  design: { read: COLS, write: COLS },
  marketing: { read: COLS, write: COLS },
  sales: {
    read: ["requests", "resources", "events", "matfiles", "testdocs", "translations", "glossary", "speakers"],
    create: ["requests"],
  },
  translator: {
    read: ["translations", "matfiles", "glossary", "testdocs", "links", "events", "resources", "speakers"],
    fields: { translations: ["status", "result", "resultName", "log", "nextUp", "passedBy", "passedAt", "segments"] },
  },
  warehouse: {
    read: ["requests", "stock", "resources", "events", "matfiles", "audits", "auditcounts", "testdocs", "speakers"],
    create: ["audits", "auditcounts"],
    fields: {
      requests: ["pack", "status"],
      stock: ["onHand", "lastCounted"],
      audits: ["status", "finishedAt", "finishedBy", "summary"],
      auditcounts: ["n", "damaged", "note", "by", "at", "audit", "stockId"],
    },
  },
};
function visibleRows(user, col) {
  const rows = db.prepare("SELECT * FROM docs WHERE col = ?").all(col).map(rowOut);
  if (["admin", "team", "design", "marketing"].includes(user.role)) return rows;
  if (col === "requests" && user.role === "sales") return rows.filter(r => r.createdBy === user.id);
  if (col === "translations" && user.role === "translator") return rows.filter(r => r.translator === user.name);
  if (col === "requests" && user.role === "warehouse") return rows.filter(r => r.type === "Event materials");
  if (col === "resources") return rows.filter(r => r.public);
  return rows;
}
const rowOut = r => ({
  ...JSON.parse(r.data),
  id: r.id,
  createdAt: r.created_at,
  createdBy: r.created_by,
  updatedAt: r.updated_at,
  updatedBy: r.updated_by,
});

const QUIET = new Set(["updatedAt", "updatedBy", "createdAt", "createdBy", "id", "booked"]);
function diff(a, b) {
  const out = [];
  for (const k of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) {
    if (QUIET.has(k)) continue;
    if (JSON.stringify(a?.[k] ?? "") !== JSON.stringify(b?.[k] ?? "")) out.push({ f: k, from: a?.[k] ?? "", to: b?.[k] ?? "" });
  }
  return out;
}
// Keep only safe, JSON-shaped values: text, numbers, yes/no, and lists or groups of those
// (event kits, checklists and translation segments are lists), with sensible size limits.
function cleanVal(v, depth) {
  if (typeof v === "string") return v.slice(0, 20000);
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  if (typeof v === "boolean" || v === null) return v;
  if (depth > 5) return undefined;
  if (Array.isArray(v))
    return v
      .slice(0, 3000)
      .map(x => cleanVal(x, depth + 1))
      .filter(x => x !== undefined);
  if (typeof v === "object") {
    const o = {};
    for (const [k, x] of Object.entries(v)) {
      if (!/^[a-zA-Z][a-zA-Z0-9_]{0,40}$/.test(k)) continue;
      const c = cleanVal(x, depth + 1);
      if (c !== undefined) o[k] = c;
    }
    return o;
  }
  return undefined;
}
function clean(body) {
  const out = {};
  for (const [k, v] of Object.entries(body || {})) {
    if (QUIET.has(k) || !/^[a-zA-Z][a-zA-Z0-9_]{0,40}$/.test(k)) continue;
    const c = cleanVal(v, 0);
    if (c !== undefined) out[k] = c;
  }
  return out;
}
const logStmt = db.prepare("INSERT INTO activity (id,entity,entity_id,label,action,changes,text,by,at) VALUES (?,?,?,?,?,?,?,?,?)");
const log = (user, col, id, label, action, changes = [], text = "") =>
  logStmt.run(
    uid(),
    col,
    id,
    String(label || "").slice(0, 200),
    action,
    JSON.stringify(changes.slice(0, 12)),
    text.slice(0, 2000),
    user.id,
    now()
  );
const labelOf = d => d.title || d.item || d.name || "";

/* ── App ──────────────────────────────────────────── */
const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
const jsonBody = express.json({ limit: "3mb" });
app.use((req, res, next) => (req.path === "/api/import" ? next() : jsonBody(req, res, next)));
app.use((req, res, next) => {
  res.set({ "X-Content-Type-Options": "nosniff", "Referrer-Policy": "same-origin", "X-Frame-Options": "SAMEORIGIN" });
  next();
});
// CSRF: state-changing API calls must come from this site
app.use("/api", (req, res, next) => {
  if (["GET", "HEAD"].includes(req.method)) return next();
  const origin = req.headers.origin;
  if (origin && new URL(origin).host !== req.headers.host) return res.status(403).json({ error: "Cross-site request refused" });
  next();
});

const auth = (req, res, next) => {
  const u = readSession(req);
  if (!u || !u.active) return res.status(401).json({ error: "Please sign in" });
  req.user = u;
  next();
};
const admin = (req, res, next) => (req.user.role === "admin" ? next() : res.status(403).json({ error: "Admins only" }));

app.get("/api/health", (req, res) => res.json({ hub: true }));

const attempts = new Map();
app.post("/api/login", (req, res) => {
  const ip = req.ip,
    a = attempts.get(ip) || { n: 0, t: Date.now() };
  if (Date.now() - a.t > 15 * 60e3) {
    a.n = 0;
    a.t = Date.now();
  }
  if (a.n >= 10) return res.status(429).json({ error: "Too many tries. Wait 15 minutes." });
  const { email, password } = req.body || {};
  const u = db.prepare("SELECT * FROM users WHERE email = ?").get(
    String(email || "")
      .toLowerCase()
      .trim()
  );
  if (!u || !u.active || !verify(String(password || ""), u.pass)) {
    a.n++;
    attempts.set(ip, a);
    return res.status(401).json({ error: "That email and password don't match." });
  }
  attempts.delete(ip);
  setSession(res, u.id);
  res.json({ user: meOut(u) });
});
app.post("/api/logout", (req, res) => {
  res.clearCookie("hub");
  res.status(204).end();
});
app.get("/api/me", auth, (req, res) => res.json({ user: meOut(req.user) }));

app.get("/api/data", auth, (req, res) => {
  const can = CAN[req.user.role] || {};
  const data = {};
  for (const c of COLS) data[c] = (can.read || []).includes(c) ? visibleRows(req.user, c) : [];
  data.activity = ["admin", "team", "design", "marketing"].includes(req.user.role)
    ? db.prepare("SELECT * FROM activity ORDER BY at DESC LIMIT 400").all().map(actOut)
    : [];
  const users = db.prepare("SELECT id,name FROM users").all();
  res.json({ data, users });
});
const actOut = a => ({
  id: a.id,
  entity: a.entity,
  entityId: a.entity_id,
  label: a.label,
  action: a.action,
  changes: JSON.parse(a.changes || "[]"),
  text: a.text,
  by: a.by,
  at: a.at,
});

app.get("/api/activity", auth, (req, res) => {
  const id = String(req.query.entityId || "");
  const rows = db.prepare("SELECT * FROM activity WHERE entity_id = ? ORDER BY at DESC LIMIT 200").all(id).map(actOut);
  if (!["admin", "team", "design", "marketing"].includes(req.user.role)) {
    const doc = db.prepare("SELECT col FROM docs WHERE id = ?").get(id);
    if (!doc || !(CAN[req.user.role].read || []).includes(doc.col)) return res.json({ items: [] });
  }
  res.json({ items: rows });
});
app.post("/api/activity", auth, (req, res) => {
  const { entity, entityId, text } = req.body || {};
  if (!COLS.includes(entity) || !text) return res.status(400).json({ error: "Missing note" });
  const doc = db.prepare("SELECT * FROM docs WHERE col = ? AND id = ?").get(entity, String(entityId));
  if (!doc) return res.status(404).json({ error: "Not found" });
  const can = CAN[req.user.role];
  const ok = (can.write || []).includes(entity) || (can.fields && can.fields[entity]);
  if (!ok) return res.status(403).json({ error: "Not allowed" });
  log(req.user, entity, doc.id, labelOf(JSON.parse(doc.data)), "comment", [], String(text));
  res.status(201).json({ ok: true });
});

app.post(
  "/api/:col",
  (req, res, next) => (COLS.includes(req.params.col) ? next() : next("route")),
  auth,
  (req, res) => {
    const col = req.params.col,
      can = CAN[req.user.role];
    if (!(can.write || []).includes(col) && !(can.create || []).includes(col)) return res.status(403).json({ error: "Not allowed" });
    const body = clean(req.body);
    if (req.user.role === "sales") {
      body.status = "New";
      if (!body.requester) body.requester = req.user.name;
    }
    // Keep the page's own id when it has one (material codes like BR-001, speaker names), so records line up
    const want = typeof req.body?.id === "string" && /^[A-Za-z0-9_.-]{1,80}$/.test(req.body.id) ? req.body.id : "";
    if (want && db.prepare("SELECT 1 FROM docs WHERE col = ? AND id = ?").get(col, want))
      return res.status(409).json({ error: "That already exists. Refresh and try again." });
    const id = want || uid(),
      t = now();
    db.prepare("INSERT INTO docs (col,id,data,created_at,created_by,updated_at,updated_by) VALUES (?,?,?,?,?,?,?)").run(
      col,
      id,
      JSON.stringify(body),
      t,
      req.user.id,
      t,
      req.user.id
    );
    log(req.user, col, id, labelOf(body), "created");
    res.status(201).json({ id });
  }
);

app.put(
  "/api/:col/:id",
  (req, res, next) => (COLS.includes(req.params.col) ? next() : next("route")),
  auth,
  (req, res) => {
    const { col, id } = req.params,
      can = CAN[req.user.role];
    const row = db.prepare("SELECT * FROM docs WHERE col = ? AND id = ?").get(col, id);
    if (!row) return res.status(404).json({ error: "Not found" });
    let patch = clean(req.body);
    if (!(can.write || []).includes(col)) {
      const allowed = can.fields && can.fields[col];
      if (!allowed) return res.status(403).json({ error: "Not allowed" });
      patch = Object.fromEntries(Object.entries(patch).filter(([k]) => allowed.includes(k)));
      if (col === "requests" && JSON.parse(row.data).type !== "Event materials") return res.status(403).json({ error: "Not allowed" });
    }
    const prev = JSON.parse(row.data),
      next = { ...prev, ...patch };
    const changes = diff(prev, next);
    if (!changes.length) return res.json({ id });
    db.prepare("UPDATE docs SET data = ?, updated_at = ?, updated_by = ? WHERE col = ? AND id = ?").run(
      JSON.stringify(next),
      now(),
      req.user.id,
      col,
      id
    );
    log(req.user, col, id, labelOf(next), "updated", changes);
    res.json({ id });
  }
);

app.delete(
  "/api/:col/:id",
  (req, res, next) => (COLS.includes(req.params.col) ? next() : next("route")),
  auth,
  (req, res) => {
    const { col, id } = req.params;
    if (!(CAN[req.user.role].write || []).includes(col)) return res.status(403).json({ error: "Not allowed" });
    const row = db.prepare("SELECT * FROM docs WHERE col = ? AND id = ?").get(col, id);
    if (!row) return res.status(204).end();
    db.prepare("DELETE FROM docs WHERE col = ? AND id = ?").run(col, id);
    log(req.user, col, id, labelOf(JSON.parse(row.data)), "deleted", [], row.data.slice(0, 2000)); // keep a copy of what was deleted
    res.status(204).end();
  }
);

// Practitioner page: no login
app.get("/api/public/resources", (req, res) => {
  const items = db
    .prepare("SELECT * FROM docs WHERE col = 'resources'")
    .all()
    .map(rowOut)
    .filter(r => r.public)
    .map(({ id, title, kind, brand, url, summary }) => ({ id, title, kind, brand, url, summary, public: true }));
  res.json({ items });
});

// Speakers for practitioners (no login): only which section they're in and the bio picked for them.
// Extra bio versions and headshot downloads stay for signed-in colleagues.
app.get("/api/public/speakers", (req, res) => {
  const items = db
    .prepare("SELECT * FROM docs WHERE col = 'speakers'")
    .all()
    .map(rowOut)
    .map(({ id, groups, pub }) => ({
      id,
      groups: Array.isArray(groups) ? groups : [],
      pub: pub && pub.text ? { label: pub.label, lang: pub.lang, text: pub.text } : null,
    }));
  res.json({ items });
});

// People
app.get("/api/users", auth, admin, (req, res) =>
  res.json({
    users: db
      .prepare("SELECT id,name,email,role,active,pass FROM users ORDER BY name")
      .all()
      .map(({ pass, ...u }) => ({ ...u, active: !!u.active, pending: !pass })),
  })
);
app.post("/api/users", auth, admin, (req, res) => {
  const { name, email, role, password } = req.body || {};
  if (!name || !email || !ROLES.includes(role)) return res.status(400).json({ error: "Name, email and role are needed" });
  if (password && String(password).length < 10)
    return res.status(400).json({ error: "Passwords need 10+ characters, or leave it blank to send a link" });
  if (role === "admin" && !isOwner(req.user)) return res.status(403).json({ error: "Only Gabby can add another admin" });
  try {
    const id = uid();
    db.prepare("INSERT INTO users (id,name,email,role,pass,active,created_at) VALUES (?,?,?,?,?,1,?)").run(
      id,
      String(name).slice(0, 80),
      String(email).toLowerCase().trim(),
      role,
      password ? hash(String(password)) : "",
      now()
    );
    const token = password ? "" : newInvite(id);
    log(req.user, "users", id, name, "created", [], token ? "Sent a set-your-password link" : "");
    res.status(201).json({ id, token });
  } catch (e) {
    res.status(400).json({ error: "That email is already in use" });
  }
});
app.put("/api/users/:id", auth, admin, (req, res) => {
  const u = db.prepare("SELECT * FROM users WHERE id = ?").get(req.params.id);
  if (!u) return res.status(404).json({ error: "Not found" });
  const { name, role, password, active } = req.body || {};
  if (role && !ROLES.includes(role)) return res.status(400).json({ error: "Unknown role" });
  if (role && role !== u.role && !isOwner(req.user)) return res.status(403).json({ error: "Only Gabby can change someone's team" });
  if (isOwner(u) && ((role && role !== "admin") || active === false))
    return res.status(400).json({ error: "The hub owner's account always stays an active admin" });
  if (password && String(password).length < 10) return res.status(400).json({ error: "Passwords need 10+ characters" });
  db.prepare("UPDATE users SET name = ?, role = ?, active = ?, pass = ? WHERE id = ?").run(
    name || u.name,
    role || u.role,
    active === false ? 0 : 1,
    password ? hash(String(password)) : u.pass,
    u.id
  );
  log(
    req.user,
    "users",
    u.id,
    name || u.name,
    "updated",
    diff(
      { name: u.name, role: u.role, active: !!u.active },
      { name: name || u.name, role: role || u.role, active: active !== false }
    ).concat(password ? [{ f: "password", from: "", to: "reset" }] : [])
  );
  res.json({ ok: true });
});

// A new set-your-password link (first time, or if they forget their password)
app.post("/api/users/:id/invite", auth, admin, (req, res) => {
  const u = db.prepare("SELECT * FROM users WHERE id = ?").get(req.params.id);
  if (!u) return res.status(404).json({ error: "Not found" });
  const token = newInvite(u.id);
  log(req.user, "users", u.id, u.name, "updated", [], "Made a new set-your-password link");
  res.json({ token, days: INVITE_DAYS });
});
app.get("/api/invite/:token", (req, res) => {
  const u = inviteUser(req.params.token);
  if (!u) return res.status(404).json({ error: "This link has expired or been used. Ask for a new one." });
  res.json({ name: u.name, email: u.email });
});
app.post("/api/invite", (req, res) => {
  const { token, password } = req.body || {};
  const u = inviteUser(token);
  if (!u) return res.status(404).json({ error: "This link has expired or been used. Ask for a new one." });
  if (String(password || "").length < 10) return res.status(400).json({ error: "Choose a password of 10 or more characters" });
  db.prepare("UPDATE users SET pass = ?, invite_hash = NULL, invite_expires = NULL WHERE id = ?").run(hash(String(password)), u.id);
  log(u, "users", u.id, u.name, "updated", [{ f: "password", from: "", to: "set by them" }]);
  setSession(res, u.id);
  res.json({ user: meOut(u) });
});

// Optional one-off import of a JSON backup copied from the hub's Studio tools page (admin only)
app.post("/api/import", auth, admin, express.json({ limit: "25mb" }), (req, res) => {
  let n = 0;
  for (const col of COLS)
    for (const d of req.body?.[col] || []) {
      const id = String(d.id || uid()),
        body = clean(d),
        t = d.updatedAt || now();
      // Files stored inside claude.ai (/_blob/...) do not exist here, so drop those links.
      for (const [k, v] of Object.entries(body))
        if (typeof v === "string" && v.startsWith("/_blob/")) {
          body[k] = "";
          if (typeof body[k + "Name"] === "string") body[k + "Name"] = "";
        }
      db.prepare("INSERT OR REPLACE INTO docs (col,id,data,created_at,created_by,updated_at,updated_by) VALUES (?,?,?,?,?,?,?)").run(
        col,
        id,
        JSON.stringify(body),
        d.createdAt || t,
        req.user.id,
        t,
        req.user.id
      );
      n++;
    }
  log(req.user, "import", "import", "Backup import", "created", [], `${n} records`);
  res.json({ imported: n });
});

/* Speakers and Educators. The full list (every bio version) and the high-resolution headshots are for signed-in
   colleagues only. Without a sign-in you get each speaker's card details and just the bio picked for practitioners. */
const SPEAKERS_FILE = path.join(__dirname, "private", "speakers.json");
let speakersCache = null;
const speakersAll = () => speakersCache || (speakersCache = JSON.parse(fs.readFileSync(SPEAKERS_FILE, "utf8")));
function speakersPublic() {
  const picked = new Map(
    db
      .prepare("SELECT * FROM docs WHERE col = 'speakers'")
      .all()
      .map(rowOut)
      .map(d => [d.id, d])
  );
  return speakersAll()
    .filter(s => !(picked.get(s.id) || {}).removed)
    .map(s => {
      const d = picked.get(s.id) || {},
        { id, name, first, last, post, role, img, card } = s;
      let bio = s.bio || {};
      if (d.pub && d.pub.text) bio = { [d.pub.lang || "en"]: String(d.pub.text).split(/\n\s*\n/) };
      else if (s.publicBio && s.publicBio.startsWith("orig-") && bio[s.publicBio.slice(5)])
        bio = { [s.publicBio.slice(5)]: bio[s.publicBio.slice(5)] };
      else if (s.publicBio) {
        const b = (s.bios || []).find(x => x.id === s.publicBio);
        if (b) bio = { [b.lang || "en"]: String(b.text).split(/\n\s*\n/) };
      }
      return { id, name, first, last, post, role, img, card, bio };
    });
}
app.get("/speakers/speakers.json", (req, res) => {
  const u = readSession(req);
  res.set("Cache-Control", "no-store");
  res.json(u && u.active ? speakersAll() : speakersPublic());
});
app.get("/speakers/hires/:file", (req, res) => {
  const u = readSession(req);
  if (!u || !u.active) return res.status(401).send("Please sign in to the hub to download headshots.");
  const f = path.basename(req.params.file),
    full = path.join(__dirname, "private", "speakers-hires", f);
  if (!fs.existsSync(full)) return res.status(404).send("Not found");
  res.download(full);
});

// Pages, scripts and styles are re-checked on every visit (so updates show straight away); pictures and PDFs are kept for an hour
app.use(
  express.static(path.join(__dirname, "public"), {
    extensions: ["html"],
    maxAge: "1h",
    setHeaders: (res, file) => {
      if (/\.(html|js|css|json)$/.test(file)) res.setHeader("Cache-Control", "no-cache");
    },
  })
);
app.use((req, res) => res.status(404).sendFile(path.join(__dirname, "public", "index.html")));

app.listen(PORT, () => console.log(`Hub running on port ${PORT}`));
