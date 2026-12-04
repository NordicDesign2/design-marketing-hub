/*
 * Hub data layer. One interface, three back ends:
 *   artifact – claude.ai shared database; every change is signed with the viewer's account
 *   api      – the hub's own server on Railway (/api); logins, roles, server-side audit log
 *   local    – demo mode in this browser only
 * The UI only ever calls Store.*, so moving to Railway changes nothing in the pages.
 */
window.Store = (() => {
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
  const data = {
    tasks: [],
    requests: [],
    print: [],
    stock: [],
    resources: [],
    social: [],
    events: [],
    quotes: [],
    labels: [],
    matfiles: [],
    newcodes: [],
    audits: [],
    auditcounts: [],
    translations: [],
    glossary: [],
    testdocs: [],
    links: [],
    activity: [],
  };
  const listeners = new Set();
  const nameCache = {};
  let mode = "local",
    me = { id: "local", name: "You", role: "team" },
    canWrite = true;
  let impl = null;

  const emit = () =>
    listeners.forEach(fn => {
      try {
        fn();
      } catch (e) {
        console.error(e);
      }
    });
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const now = () => new Date().toISOString();
  const strip = o => {
    const c = { ...o };
    delete c.id;
    return c;
  };

  // fields we never show in a change list
  const QUIET = new Set(["updatedAt", "updatedBy", "createdAt", "createdBy", "id", "booked"]);
  function diff(prev, next) {
    const out = [];
    const keys = new Set([...Object.keys(prev || {}), ...Object.keys(next || {})]);
    for (const k of keys) {
      if (QUIET.has(k)) continue;
      const a = prev ? prev[k] : undefined,
        b = next ? next[k] : undefined;
      if (JSON.stringify(a ?? "") !== JSON.stringify(b ?? "")) out.push({ f: k, from: a ?? "", to: b ?? "" });
    }
    return out;
  }

  /* ── artifact back end (claude.ai) ─────────────────── */
  const Artifact = {
    async init() {
      const db = await window.claude.use("db");
      if (!db) return false;
      const user = await window.claude.use("user");
      this.db = db;
      this.user = user;
      const id = user ? await user.id() : null;
      me = { id: id || "anon", name: "You", role: "team" };
      if (user && id) {
        try {
          const p = await user.profiles([id]);
          me.name = (p[id] && p[id].name) || "You";
          nameCache[id] = me.name;
        } catch (e) {}
        try {
          const c = await user.can("data.write");
          canWrite = c !== false;
        } catch (e) {}
      }
      const timer = setTimeout(() => {
        Store.slow = true;
        emit();
      }, 10000);
      for (const col of COLS) {
        db.collection(col).onSnapshot(
          snap => {
            clearTimeout(timer);
            data[col] = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            Store.loaded = true;
            Store.slow = false;
            emit();
          },
          err => {
            clearTimeout(timer);
            console.warn(col, err);
            Store.error = err.code;
            emit();
          }
        );
      }
      db.collection("activity")
        .orderBy("at", "desc")
        .limit(400)
        .onSnapshot(
          snap => {
            data.activity = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            emit();
          },
          err => console.warn("activity", err)
        );
      return true;
    },
    async put(col, id, body) {
      await this.db.doc(col + "/" + id).set(body);
    },
    async del(col, id) {
      await this.db.doc(col + "/" + id).delete();
    },
    async log(ev) {
      await this.db.collection("activity").doc(uid()).set(ev);
    },
    history(entityId, cb) {
      return this.db
        .collection("activity")
        .where("entityId", "==", entityId)
        .onSnapshot(
          s => cb(s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.at > a.at ? 1 : -1))),
          () => cb(null)
        );
    },
    async names(ids) {
      const need = ids.filter(i => i && !(i in nameCache));
      if (need.length && this.user) {
        try {
          const p = await this.user.profiles(need);
          for (const i of need) nameCache[i] = (p[i] && p[i].name) || "Someone";
        } catch (e) {}
      }
    },
  };

  /* ── api back end (Railway) ────────────────────────── */
  const Api = {
    async call(method, url, body) {
      const r = await fetch(url, {
        method,
        credentials: "same-origin",
        headers: body ? { "Content-Type": "application/json" } : {},
        body: body ? JSON.stringify(body) : undefined,
      });
      if (r.status === 401) {
        Store.needLogin = true;
        emit();
        throw new Error("login");
      }
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || r.statusText);
      return r.status === 204 ? null : r.json();
    },
    async probe() {
      try {
        const r = await fetch("/api/health", { credentials: "same-origin" });
        return r.ok && (await r.json()).hub === true;
      } catch (e) {
        return false;
      }
    },
    async init() {
      try {
        const r = await this.call("GET", "/api/me");
        me = r.user;
        canWrite = true;
      } catch (e) {
        Store.needLogin = true;
        return true;
      }
      await this.refresh();
      setInterval(() => {
        if (!document.hidden) this.refresh().catch(() => {});
      }, 15000);
      return true;
    },
    async refresh() {
      const d = await this.call("GET", "/api/data");
      for (const k of Object.keys(d.data)) data[k] = d.data[k];
      for (const u of d.users || []) nameCache[u.id] = u.name;
      Store.loaded = true;
      emit();
    },
    async login(email, password) {
      const r = await this.call("POST", "/api/login", { email, password });
      me = r.user;
      Store.needLogin = false;
      await this.refresh();
    },
    async logout() {
      await this.call("POST", "/api/logout");
      location.reload();
    },
    // the server writes the audit entry itself, so the client never logs
    async save(col, doc) {
      const r =
        doc.id && data[col].some(x => x.id === doc.id)
          ? await this.call("PUT", `/api/${col}/${encodeURIComponent(doc.id)}`, strip(doc))
          : await this.call("POST", `/api/${col}`, doc); // a given id (material code, speaker) is kept
      await this.refresh();
      return r;
    },
    async del(col, id) {
      await this.call("DELETE", `/api/${col}/${encodeURIComponent(id)}`);
      await this.refresh();
    },
    async comment(ev) {
      await this.call("POST", "/api/activity", ev);
      await this.refresh();
    },
    history(entityId, cb) {
      let live = true;
      const go = () =>
        this.call("GET", "/api/activity?entityId=" + encodeURIComponent(entityId))
          .then(r => live && cb(r.items))
          .catch(() => cb(null));
      go();
      const t = setInterval(go, 15000);
      return () => {
        live = false;
        clearInterval(t);
      };
    },
    async names() {},
    async publicResources() {
      const r = await fetch("/api/public/resources");
      return r.ok ? (await r.json()).items : [];
    },
  };

  /* ── local demo back end ───────────────────────────── */
  const Local = {
    key: "nordic-hub-demo-v1",
    init() {
      try {
        const s = JSON.parse(localStorage.getItem(this.key) || "null");
        if (s) Object.assign(data, s);
      } catch (e) {}
      try {
        me.name = localStorage.getItem(this.key + "-me") || "Gabby";
      } catch (e) {
        me.name = "Gabby";
      }
      me.id = "local:" + me.name;
      nameCache[me.id] = me.name;
      Store.loaded = true;
      return true;
    },
    persist() {
      try {
        localStorage.setItem(this.key, JSON.stringify(data));
      } catch (e) {}
    },
    async put(col, id, body) {
      const i = data[col].findIndex(x => x.id === id);
      const row = { id, ...body };
      if (i < 0) data[col].push(row);
      else data[col][i] = row;
      this.persist();
      emit();
    },
    async del(col, id) {
      data[col] = data[col].filter(x => x.id !== id);
      this.persist();
      emit();
    },
    async log(ev) {
      data.activity.unshift({ id: uid(), ...ev });
      data.activity = data.activity.slice(0, 600);
      this.persist();
      emit();
    },
    history(entityId, cb) {
      const f = () => cb(data.activity.filter(a => a.entityId === entityId));
      f();
      listeners.add(f);
      return () => listeners.delete(f);
    },
    async names() {},
    setName(n) {
      me.name = n;
      me.id = "local:" + n;
      nameCache[me.id] = n;
      try {
        localStorage.setItem(this.key + "-me", n);
      } catch (e) {}
      emit();
    },
  };

  /* ── shared logic for artifact + local (client-side audit) ── */
  async function saveClient(col, doc, label) {
    const isNew = !doc.id || !data[col].some(x => x.id === doc.id);
    const id = doc.id || uid();
    const prev = isNew ? null : data[col].find(x => x.id === id);
    const body = { ...(prev ? strip(prev) : {}), ...strip(doc), updatedAt: now(), updatedBy: me.id };
    if (isNew) {
      body.createdAt = body.updatedAt;
      body.createdBy = me.id;
    }
    const changes = diff(prev && strip(prev), body);
    if (!isNew && !changes.length) return { id };
    await impl.put(col, id, body);
    await impl.log({
      entity: col,
      entityId: id,
      label: label || body.title || body.item || body.name || "",
      action: isNew ? "created" : "updated",
      changes: isNew ? [] : changes.slice(0, 12),
      by: me.id,
      at: body.updatedAt,
    });
    return { id };
  }

  const Store = {
    data,
    loaded: false,
    needLogin: false,
    slow: false,
    error: null,
    get mode() {
      return mode;
    },
    get me() {
      return me;
    },
    get canWrite() {
      return canWrite;
    },
    on(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    name(id) {
      return nameCache[id] || (id && id.startsWith("local:") ? id.slice(6) : "Someone");
    },
    async init(pref) {
      const hasClaude = !!(window.claude && typeof window.claude.use === "function");
      if ((pref === "auto" || pref === "artifact") && hasClaude) {
        mode = "artifact";
        impl = Artifact;
        if (await Artifact.init()) return mode;
      }
      if (pref === "auto" || pref === "api") {
        if (await Api.probe()) {
          mode = "api";
          impl = Api;
          await Api.init();
          return mode;
        }
      }
      mode = "local";
      impl = Local;
      Local.init();
      return mode;
    },
    async save(col, doc, label) {
      if (mode === "api") return Api.save(col, doc);
      return saveClient(col, doc, label);
    },
    async remove(col, doc) {
      if (mode === "api") return Api.del(col, doc.id);
      await impl.del(col, doc.id);
      await impl.log({
        entity: col,
        entityId: doc.id,
        label: doc.title || doc.item || doc.name || "",
        action: "deleted",
        changes: [],
        by: me.id,
        at: now(),
      });
    },
    async comment(col, doc, text) {
      const ev = {
        entity: col,
        entityId: doc.id,
        label: doc.title || doc.item || doc.name || "",
        action: "comment",
        text,
        by: me.id,
        at: now(),
      };
      if (mode === "api") return Api.comment(ev);
      return impl.log(ev);
    },
    async quiet(col, doc) {
      if (mode === "api") return Api.save(col, doc);
      const prev = data[col].find(x => x.id === doc.id);
      await impl.put(col, doc.id, { ...(prev ? strip(prev) : {}), ...strip(doc), updatedAt: now() });
    },
    history(entityId, cb) {
      return impl.history(entityId, cb);
    },
    async resolveNames(ids) {
      await impl.names([...new Set(ids)]);
    },
    login: (e, p) => Api.login(e, p),
    logout: () => Api.logout(),
    publicResources: () => Api.publicResources(),
    setLocalName: n => Local.setName(n),
    exportAll() {
      return JSON.stringify(data, null, 2);
    },
    async importRows(col, rows) {
      for (const r of rows) await Store.save(col, r);
    },
  };
  return Store;
})();
