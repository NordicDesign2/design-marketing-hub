{
  const C = window.HUB_CONFIG,
    S = window.Store,
    D = S.data;
  C.team = (C.people || [])
    .map(p => p.name)
    .concat(C.team || [])
    .filter((v, i, a) => a.indexOf(v) === i);
  const $ = s => document.querySelector(s);
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const designTool = u =>
    /^https:\/\/([a-z0-9-]+\.)*figma\.com\//i.test(u || "")
      ? "Figma"
      : /^https:\/\/([a-z0-9-]+\.)*canva\.(com|link)\//i.test(u || "")
        ? "Canva"
        : "";
  const openArt = (u, small) => {
    const t = designTool(u);
    return t
      ? `<a class="${small ? "art-chip" : "btn"}" href="${esc(u)}" target="_blank" rel="noopener" data-art>${small ? esc(t) : "Open in " + esc(t) + " →"}</a>`
      : "";
  };
  const safeUrl = u => (/^https:\/\//i.test(u || "") || /^\/(?!\/)/.test(u || "") || /^[a-z]+\/[a-z0-9._\/-]*$/i.test(u || "") ? u : "");
  const ownPage = u => !!u && !/^https?:/i.test(u);
  const today = () => new Date().toISOString().slice(0, 10);
  const fmtDate = d =>
    d ? new Date(d.length === 10 ? d + "T12:00:00" : d).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "";
  const fmtDateY = d =>
    d
      ? new Date(d.length === 10 ? d + "T12:00:00" : d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
      : "";
  const ago = iso => {
    if (!iso) return "";
    const s = (Date.now() - new Date(iso)) / 1000;
    if (s < 60) return "just now";
    if (s < 3600) return Math.floor(s / 60) + " min ago";
    if (s < 86400) return Math.floor(s / 3600) + " h ago";
    if (s < 604800) return Math.floor(s / 86400) + " d ago";
    return fmtDate(iso);
  };
  const initials = n =>
    String(n || "?")
      .split(/\s+/)
      .map(w => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
  const match = (o, ...k) =>
    !state.q ||
    k.some(f =>
      String(o[f] || "")
        .toLowerCase()
        .includes(state.q)
    );
  const pl = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const opts = (list, v) => list.map(o => `<option${o === v ? " selected" : ""}>${esc(o)}</option>`).join("");

  const state = { view: "home", q: "", as: "design", jobsMode: "sections", jobOwner: "", showDone: false, printFilter: "", feedWho: "" };
  try {
    Object.assign(state, JSON.parse(localStorage.getItem("hub-ui") || "{}"), { q: "" });
    if (state.as === "team") state.as = "design";
  } catch (e) {}
  const remember = () => {
    try {
      localStorage.setItem(
        "hub-ui",
        JSON.stringify({ jobsMode: state.jobsMode, as: state.as, showDone: state.showDone, overviewFor: state.overviewFor })
      );
    } catch (e) {}
  };

  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("on");
    clearTimeout(toast.t);
    toast.t = setTimeout(() => t.classList.remove("on"), 2400);
  }
  async function guard(p, ok) {
    try {
      await p;
      if (ok) toast(ok);
    } catch (e) {
      if (e.message !== "login") toast("Couldn't save: " + (e.message || e.code || "try again"));
      console.error(e);
    }
  }

  /* ── Who can see what ────────────────────────────── */
  const ROLE_VIEWS = {
    team: [
      "home",
      "events",
      "materials",
      "jobs",
      "social",
      "requests",
      "print",
      "stock",
      "audit",
      "translations",
      "tws",
      "activity",
      "tools",
      "signature",
      "instructions",
      "sales",
      "warehouse",
      "translator",
      "customers",
      "speakers",
    ],
    admin: [
      "home",
      "events",
      "materials",
      "jobs",
      "social",
      "requests",
      "print",
      "stock",
      "audit",
      "translations",
      "tws",
      "activity",
      "tools",
      "signature",
      "instructions",
      "sales",
      "warehouse",
      "translator",
      "customers",
      "people",
      "speakers",
    ],
    sales: ["sales", "events", "materials", "translations", "customers", "instructions", "speakers", "signature"],
    translator: ["translator", "tws", "events", "materials", "customers", "instructions", "speakers", "signature"],
    warehouse: ["warehouse", "materials", "stock", "audit", "speakers", "signature"],
    customer: ["customers", "instructions", "speakers"],
  };
  const role = () => {
    const r = S.mode === "api" ? (S.needLogin ? "customer" : S.me.role) : state.as;
    return r === "design" || r === "marketing" ? "team" : r;
  };
  const allowed = v => (ROLE_VIEWS[role()] || ROLE_VIEWS.customer).includes(v);
  const isTeam = () => ["team", "admin"].includes(role());
  // Who may change things on the current page. The server checks too; this just hides buttons people can't use.
  const canW = () => S.canWrite && (isTeam() || ["audit", "warehouse", "translator", "tws", "sales"].includes(state.view));
  const ROLE_LABEL = {
    admin: "Admin (everything + people)",
    design: "Design",
    marketing: "Marketing",
    sales: "Practitioner Support",
    warehouse: "Warehouse",
    translator: "Translator",
    team: "Design",
  };

  const NAV = [
    ["", [["home", "Overview"]]],
    [
      "Your page",
      [
        ["sales", "Practitioner Support"],
        ["warehouse", "Packing and dispatch"],
        ["translator", "Your translations"],
      ],
      "own",
    ],
    [
      "Work",
      [
        ["requests", "Requests"],
        ["jobs", "Design jobs"],
        ["social", "Social media"],
        ["translations", "Translations"],
      ],
    ],
    [
      "Events & materials",
      [
        ["events", "Events"],
        ["materials", "Materials catalogue"],
        ["print", "Print"],
      ],
    ],
    [
      "Resources",
      [
        ["customers", "Materials to download"],
        ["instructions", "Test kit instructions"],
        ["speakers", "Speakers and Educators"],
        ["signature", "Email signature"],
        ["tools", "Links"],
      ],
      "res",
    ],
    [
      "Team views",
      [
        ["sales", "Practitioner Support"],
        ["warehouse", "Warehouse"],
        ["customers", "Practitioners"],
        ["translator", "Translators"],
      ],
      "team",
    ],
    ["Admin", [["people", "People and passwords"]]],
  ];
  const lowStock = () => D.stock.filter(s => stockLevel(s) === "reorder");
  const warnStock = () => D.stock.filter(s => stockLevel(s) === "warn");
  const openJobs = () => D.tasks.filter(t => t.status !== "Done");
  const newReqs = () => D.requests.filter(r => r.status === "New");
  function counts(v) {
    if (v === "jobs") return [openJobs().length, false];
    if (v === "requests") {
      const n = newReqs().length;
      return [n, n > 0];
    }
    if (v === "print") return [D.print.filter(p => !isDone(p)).length, D.print.some(p => p.status === "Problem (ongoing)")];
    if (v === "stock") {
      const n = lowStock().length;
      return [n, n > 0];
    }
    if (v === "social") {
      const n = D.social.filter(p => p.status === "Ready for sign-off").length;
      return [n, n > 0];
    }
    if (v === "warehouse") {
      const n = toPack().length;
      return [n, false];
    }
    if (v === "events") {
      const n = D.events.filter(isUpcoming).length;
      return [n, false];
    }
    return [0, false];
  }
  const COUNT_TIPS = {
    jobs: "{n} design jobs not done yet",
    requests: "{n} new requests to look at",
    print: "{n} print jobs in progress",
    stock: "{n} items to reorder",
    social: "{n} posts waiting for sign-off",
    warehouse: "{n} event kits to pack",
    events: "{n} events coming up",
  };
  const HOT_TIPS = { print: "Orange: at least one has a problem right now." };
  function renderNav() {
    const isTeam = ["team", "admin"].includes(role());
    $("#nav").innerHTML = NAV.map(([g, items, kind]) => {
      if (kind === "team" && !isTeam) return "";
      if (kind === "own" && isTeam) return "";
      const vis = items.filter(([v]) => allowed(v) && !(kind === "res" && v === "customers" && isTeam));
      if (!vis.length) return "";
      const NH = {
        "Your page": "#0078c0",
        Work: "#00a8a8",
        "Events & materials": "#e87030",
        Resources: "#209848",
        "Team views": "#702868",
        Admin: "#d02058",
      };
      return (
        `<div class="nav-sec${g ? "" : " nav-top"}" style="--g:${NH[g] || "var(--accent)"}">` +
        (g ? `<div class="nav-group">${esc(g)}</div>` : "") +
        vis
          .map(([v, label]) => {
            const [n, hot] = counts(v);
            const tip = n ? (COUNT_TIPS[v] || "").replace("{n}", n) + (hot && HOT_TIPS[v] ? " " + HOT_TIPS[v] : "") : "";
            return `<a class="nav-link${state.view === v || { audit: "materials", stock: "materials", tws: role() === "translator" ? "translator" : "translations" }[state.view] === v ? " on" : ""}" href="#${v}"${tip ? ` title="${esc(tip)}"` : ""}><span class="dot"></span>${esc(label)}${n ? `<span class="count${hot ? " hot" : ""}" aria-label="${esc(tip)}">${n}</span>` : ""}</a>`;
          })
          .join("") +
        `</div>`
      );
    }).join("");
    const me = $("#me");
    if (S.mode === "api") {
      me.innerHTML = S.needLogin
        ? `<button class="btn" id="signin">Team sign in</button>`
        : `Signed in as <b>${esc(S.me.name)}</b><br><span class="muted">${esc({ admin: "Admin", sales: "Practitioner Support" }[S.me.role] || ROLE_LABEL[S.me.role] || S.me.role)}</span><br><button class="btn ghost" id="signout" style="padding-left:0">Sign out</button>`;
    } else {
      me.innerHTML =
        (S.mode === "local"
          ? `Working as <select id="who" aria-label="Your name">${opts(C.team, S.me.name)}</select>`
          : `Signed in as <b>${esc(S.me.name)}</b>`) +
        `<label style="margin-top:10px">Preview as<select id="as">${[
          ["design", "Design"],
          ["marketing", "Marketing"],
          ["sales", "Practitioner Support"],
          ["warehouse", "Warehouse"],
          ["translator", "Translator"],
          ["customer", "Practitioner"],
        ]
          .map(([v, l]) => `<option value="${v}"${state.as === v ? " selected" : ""}>${l}</option>`)
          .join("")}</select></label>`;
    }
  }

  /* ── Drawer ──────────────────────────────────────── */
  let drawerCleanup = null;
  function openDrawer(title, html, mount) {
    closeDrawer();
    $("#drawer-title").textContent = title;
    $("#drawer-body").innerHTML = html;
    $("#drawer").hidden = false;
    drawerCleanup = mount ? mount($("#drawer-body")) : null;
    setTimeout(() => $("#drawer-body").querySelector("input,select,textarea,button")?.focus(), 30);
  }
  function closeDrawer() {
    if (typeof drawerCleanup === "function") drawerCleanup();
    drawerCleanup = null;
    $("#drawer").hidden = true;
  }

  /* ── Forms ───────────────────────────────────────── */
  function field(f, v) {
    const id = "f-" + f.k,
      full = f.full ? " full" : "";
    if (f.type === "select")
      return `<label class="${full}" for="${id}">${esc(f.label)}<select id="${id}" name="${f.k}"><option value="">${esc(f.none || "")}</option>${opts(f.opts, v)}</select></label>`;
    if (f.type === "matpick")
      return `<label class="${full} matpick" for="${id}">${esc(f.label)}<input id="${id}" name="${f.k}" type="text"${f.req ? " required" : ""} value="${esc(v)}" placeholder="${f.multi ? "Type a name or code to add materials" : "Start typing a name or code, e.g. DNA Gut or CL-045"}" autocomplete="off" data-matpick="${f.multi ? "multi" : "single"}"><div class="mp-list" role="listbox" hidden></div></label>`;
    if (f.type === "combo")
      return `<label class="${full}" for="${id}">${esc(f.label)}<input id="${id}" name="${f.k}" type="text" list="${id}-list"${f.req ? " required" : ""} value="${esc(v)}" placeholder="Pick or type a new one" autocomplete="off"><datalist id="${id}-list">${(f.opts || []).map(o => `<option value="${esc(o)}">`).join("")}</datalist></label>`;
    if (f.type === "textarea")
      return `<label class="full" for="${id}">${esc(f.label)}<textarea id="${id}" name="${f.k}">${esc(v)}</textarea></label>`;
    if (f.type === "check")
      return `<label class="${full}" style="flex-direction:row;align-items:center;gap:10px"><input type="checkbox" name="${f.k}"${v ? " checked" : ""} style="width:20px;height:20px">${esc(f.label)}</label>`;
    return `<label class="${full}" for="${id}">${esc(f.label)}<input id="${id}" name="${f.k}" type="${f.type || "text"}" value="${esc(v)}"${f.req ? " required" : ""}${f.type === "number" ? ' inputmode="decimal" step="any"' : ""}></label>`;
  }
  const formHtml = (fields, o) => `<form class="form" id="rec-form">${fields.map(f => field(f, o[f.k])).join("")}</form>`;
  document.addEventListener("input", e => {
    const ta = e.target.closest?.("[data-segtr]");
    if (!ta) return;
    const id = ta.dataset.segtr;
    clearTimeout(segTimer[id]);
    segTimer[id] = setTimeout(() => saveSeg(id, { tr: ta.value }), 700);
  });
  /* Material picker: type part of a name, code, test or language and pick from pictures */
  function mpMatches(q) {
    const words = q
      .toLowerCase()
      .split(/[\s,]+/)
      .filter(Boolean);
    if (!words.length) return [];
    const out = [];
    for (const m of Object.values(MAT)) {
      const hay = `${m.code} ${m.name} ${m.language || ""} ${m.cat || ""} ${m.section || ""} ${m.brand || ""}`.toLowerCase();
      if (words.every(w => hay.includes(w))) out.push(m);
      if (out.length > 60) break;
    }
    const q0 = words[0];
    return out
      .sort(
        (a, b) =>
          (b.code.toLowerCase() === q0) - (a.code.toLowerCase() === q0) ||
          b.name.toLowerCase().startsWith(q0) - a.name.toLowerCase().startsWith(q0)
      )
      .slice(0, 12);
  }
  function mpShow(inp) {
    const list = inp.parentElement.querySelector(".mp-list");
    if (!list) return;
    const multi = inp.dataset.matpick === "multi",
      q = multi ? inp.value.split(",").pop().trim() : inp.value.replace(/ · .*/, "");
    const hits = q.length >= 2 ? mpMatches(q) : [];
    if (!hits.length) {
      list.hidden = !(q.length >= 2);
      list.innerHTML = q.length >= 2 ? `<div class="mp-empty">No material matches “${esc(q)}”. Try fewer letters or the code.</div>` : "";
      return;
    }
    list.innerHTML = hits
      .map(
        (m, i) =>
          `<div class="mp-item${i === 0 ? " on" : ""}" role="option" data-mpcode="${esc(m.code)}">${m.thumb ? `<img src="${esc(m.thumb)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` : `<span class="mp-ph"></span>`}<span><b>${esc(m.name)}</b><small>${esc([m.code, m.language, m.cat].filter(Boolean).join(" · "))}</small></span></div>`
      )
      .join("");
    list.hidden = false;
  }
  function mpPick(inp, code) {
    const m = MAT[code] || { code, name: "" };
    if (inp.dataset.matpick === "multi") {
      const parts = inp.value
        .split(",")
        .map(x => x.trim())
        .filter(Boolean);
      parts.pop();
      if (!parts.includes(code)) parts.push(code);
      inp.value = parts.join(", ") + ", ";
    } else inp.value = code + (m.name ? " · " + m.name : "");
    const list = inp.parentElement.querySelector(".mp-list");
    if (list) list.hidden = true;
    inp.focus();
  }
  document.addEventListener("input", e => {
    if (e.target.matches?.("[data-matpick]")) mpShow(e.target);
  });
  document.addEventListener("focusin", e => {
    if (e.target.matches?.("[data-matpick]") && e.target.value) mpShow(e.target);
  });
  document.addEventListener("focusout", e => {
    if (e.target.matches?.("[data-matpick]"))
      setTimeout(() => {
        const l = e.target.parentElement.querySelector(".mp-list");
        if (l && !l.contains(document.activeElement)) l.hidden = true;
      }, 150);
  });
  document.addEventListener("mousedown", e => {
    const it = e.target.closest(".mp-item");
    if (!it) return;
    e.preventDefault();
    mpPick(it.closest("label").querySelector("[data-matpick]"), it.dataset.mpcode);
  });
  document.addEventListener("keydown", e => {
    const inp = e.target;
    if (!inp.matches?.("[data-matpick]")) return;
    const list = inp.parentElement.querySelector(".mp-list");
    if (!list || list.hidden) return;
    const items = [...list.querySelectorAll(".mp-item")];
    let i = items.findIndex(x => x.classList.contains("on"));
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (items[i]) items[i].classList.remove("on");
      i = (i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      items[i].classList.add("on");
      items[i].scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter" && items[i]) {
      e.preventDefault();
      mpPick(inp, items[i].dataset.mpcode);
    } else if (e.key === "Escape") list.hidden = true;
  });

  function readForm(form, fields) {
    const out = {};
    for (const f of fields) {
      const el = form.querySelector(`[name="${f.k}"]`);
      if (!el) continue;
      out[f.k] = f.type === "check" ? el.checked : f.type === "number" ? (el.value === "" ? "" : Number(el.value)) : el.value.trim();
    }
    return out;
  }

  const F = {
    tasks: [
      { k: "title", label: "Job", full: true, req: true },
      { k: "section", label: "Section", type: "select", opts: C.sections },
      { k: "status", label: "Status", type: "select", opts: C.taskStatuses },
      { k: "owner", label: "Owner", type: "select", opts: C.team },
      { k: "priority", label: "Priority", type: "select", opts: ["High", "Normal", "Low"] },
      { k: "due", label: "Due", type: "date" },
      { k: "brand", label: "Brand", type: "select", opts: ["Nordic Laboratories", "dnalife", "Dual (Canada)", "Nordic Health"] },
      { k: "approver", label: "Signed off by", type: "select", opts: C.team },
      { k: "nextUp", label: "Pass to (shows on their Overview)", type: "select", opts: C.team },
      { k: "waitingOn", label: "Waiting on (notes)", full: true },
      { k: "link", label: "Figma, Canva or file link", type: "url", full: true },
      { k: "eventId", label: "Event (optional)", type: "select", opts: [], none: "Not linked to an event" },
      { k: "materials", label: "Materials", type: "matpick", multi: true, full: true },
      { k: "notes", label: "Notes", type: "textarea" },
    ],
    requests: [
      { k: "title", label: "What do you need?", full: true, req: true },
      { k: "type", label: "Type", type: "select", opts: C.requestTypes },
      { k: "region", label: "Market / language", type: "select", opts: C.regions },
      { k: "requester", label: "Your name" },
      { k: "neededBy", label: "Needed by", type: "date" },
      { k: "qty", label: "Quantity (if printed)", type: "number" },
      { k: "event", label: "Event (if any)" },
      { k: "eventId", label: "Event in the hub (optional)", type: "select", opts: [], team: true, none: "Not linked to an event" },
      { k: "details", label: "Details, sizes, wording, links", type: "textarea" },
    ],
    print: [
      { k: "item", label: "Product", full: true, req: true },
      { k: "category", label: "Material / type", type: "combo" },
      { k: "status", label: "Status", type: "select", opts: C.printStatuses },
      { k: "spec", label: "Spec", type: "combo", full: true },
      { k: "version", label: "Version / language" },
      { k: "qty", label: "Quantity", type: "number" },
      { k: "printer", label: "Printer", type: "combo" },
      { k: "cost", label: "Cost", type: "number" },
      { k: "currency", label: "Currency", type: "select", opts: C.currencies || ["GBP"] },
      { k: "invoice", label: "Order number" },
      { k: "ordered", label: "Order date", type: "date" },
      { k: "arriveBy", label: "Arrive by", type: "date" },
      { k: "delivered", label: "Delivered", type: "date" },
      { k: "stockId", label: "Add to stock item on delivery", type: "select", opts: [] },
      { k: "eventId", label: "Event (optional)", type: "select", opts: [], none: "Not linked to an event" },
      { k: "materials", label: "Materials", type: "matpick", multi: true, full: true },
      { k: "starred", label: "Red star (urgent)", type: "check" },
      { k: "notes", label: "Order notes", type: "textarea" },
      { k: "deliveryNotes", label: "Notes on delivery", type: "textarea" },
    ],
    stock: [
      { k: "item", label: "Item", full: true, req: true },
      {
        k: "category",
        label: "Category",
        type: "select",
        opts: [
          "Roll-up banners",
          "Backlit & large banners",
          "Brochures & flyers",
          "Clinical handouts & guides",
          "Posters",
          "Price lists",
          "Special offer forms",
          "Stands, merchandise & extras",
        ],
      },
      { k: "code", label: "Catalogue code" },
      { k: "location", label: "Location", type: "select", opts: C.stockLocations },
      { k: "onHand", label: "On hand", type: "number" },
      { k: "warnAt", label: "“May be low” at or below (blank = 200 for paper items)", type: "number" },
      { k: "reorderAt", label: "Reorder at or below (blank = 100 for paper items)", type: "number" },
      { k: "unit", label: "Unit (e.g. copies, boxes)" },
      { k: "notes", label: "Notes", type: "textarea" },
    ],
    social: [
      { k: "title", label: "Post", full: true, req: true },
      { k: "date", label: "Goes out on", type: "date" },
      { k: "channel", label: "Channel", type: "select", opts: C.socialChannels },
      { k: "status", label: "Status", type: "select", opts: C.socialStatuses },
      {
        k: "brand",
        label: "Brand",
        type: "select",
        opts: ["Nordic Laboratories", "dnalife", "Nordic Health", "Nordic VMS", "Functional Future"],
      },
      { k: "owner", label: "Planned by", type: "select", opts: C.team },
      { k: "maker", label: "Made by", type: "select", opts: C.team },
      { k: "approver", label: "Signed off by", type: "select", opts: C.team },
      { k: "campaign", label: "Campaign" },
      { k: "eventId", label: "Event (optional)", type: "select", opts: [], none: "Not linked to an event" },
      { k: "materials", label: "Materials", type: "matpick", multi: true, full: true },
      { k: "link", label: "Figma or Canva link", type: "url", full: true },
      { k: "caption", label: "Caption / copy", type: "textarea" },
      { k: "notes", label: "Brief and notes", type: "textarea" },
    ],
    quotes: [
      { k: "product", label: "Product", full: true, req: true },
      { k: "material", label: "Material / type", type: "combo" },
      { k: "spec", label: "Spec", type: "combo", full: true },
      { k: "qty", label: "Quantity", type: "number" },
      { k: "printer", label: "Printer", type: "combo" },
      { k: "price", label: "Price", type: "number" },
      { k: "currency", label: "Currency", type: "select", opts: C.currencies || ["GBP"] },
      { k: "date", label: "Quote date", type: "date" },
      { k: "validUntil", label: "Valid until", type: "date" },
      { k: "notes", label: "Notes (delivery, lead time, contact)", type: "textarea" },
    ],
    labels: [
      { k: "supplement", label: "Supplement", full: true, req: true },
      { k: "country", label: "Country" },
      { k: "language", label: "Language" },
      { k: "version", label: "Artwork version" },
      { k: "size", label: "Size", type: "combo" },
      { k: "updated", label: "Artwork updated (MM/YY)" },
      { k: "lastPrinted", label: "Last printed (MM/YY)" },
      { k: "qty", label: "Quantity printed", type: "number" },
      { k: "price", label: "Price (£)", type: "number" },
      { k: "artwork", label: "Artwork link", type: "url", full: true },
      { k: "notes", label: "New artwork not yet printed / notes", type: "textarea" },
    ],
    events: [
      { k: "name", label: "Event", full: true, req: true },
      { k: "type", label: "Type", type: "select", opts: C.eventTypes || [] },
      { k: "status", label: "Status", type: "select", opts: C.eventStatuses || [] },
      { k: "start", label: "Starts", type: "date" },
      { k: "end", label: "Ends", type: "date" },
      { k: "venue", label: "Venue" },
      { k: "city", label: "City" },
      { k: "country", label: "Country" },
      { k: "owner", label: "Lead", type: "select", opts: C.team },
      { k: "shipBy", label: "Ship kit by", type: "date" },
      { k: "returnBy", label: "Kit back by", type: "date" },
      { k: "notes", label: "Notes", type: "textarea" },
    ],
    resources: [
      { k: "title", label: "Title", full: true, req: true },
      { k: "kind", label: "Type", type: "select", opts: ["Brochure", "Flyer", "Cheat sheet", "Video", "Webinar", "Order form", "Other"] },
      { k: "brand", label: "Brand", type: "select", opts: ["Nordic Laboratories", "dnalife", "Both"] },
      { k: "url", label: "Link (https://…)", type: "url", full: true },
      { k: "summary", label: "Short description", type: "textarea" },
      { k: "public", label: "Show on the practitioner page", type: "check", full: true },
    ],
  };
  const COL_NAME = {
    quotes: "Quote",
    labels: "Supplement label",
    events: "Event",
    social: "Social post",
    tasks: "Design job",
    requests: "Request",
    print: "Print job",
    stock: "Stock item",
    resources: "Resource",
  };

  // On our own site (Railway) a Figma or Canva design can be previewed in place; claude.ai blocks other sites in frames.
  function artEmbed(u) {
    const t = designTool(u);
    if (!t) return "";
    const path = u.replace(/^https:\/\/([a-z0-9-]+\.)*figma\.com\//i, "");
    const src =
      t === "Figma"
        ? "https://embed.figma.com/" + path + (path.includes("?") ? "&" : "?") + "embed-host=nordic-hub"
        : u.replace(/\/(edit|view)(\?.*)?$/, "/view?embed");
    return `<iframe class="art-frame" src="${esc(src)}" title="${esc(t)} preview" loading="lazy" allowfullscreen></iframe>`;
  }

  // Past values, most used first, for pick-or-type fields (spec, printer)
  function pastValues(col, k) {
    const n = {};
    (D[col] || []).forEach(r => {
      const v = String(r[k] || "").trim();
      if (v) n[v] = (n[v] || 0) + 1;
    });
    if (k === "printer")
      (C.printers || []).forEach(p => {
        n[p] = n[p] || 0;
      });
    if (k === "category" && col === "print")
      (C.printCategories || []).forEach(p => {
        n[p] = n[p] || 0;
      });
    if (col === "quotes") {
      const map = { material: "category", spec: "spec", printer: "printer" };
      if (map[k])
        D.print.forEach(r => {
          const v = String(r[map[k]] || "").trim();
          if (v) n[v] = (n[v] || 0) + 1;
        });
      if (k === "material")
        (C.printCategories || []).forEach(p => {
          n[p] = n[p] || 0;
        });
      if (k === "printer")
        (C.printers || []).forEach(p => {
          n[p] = n[p] || 0;
        });
    }
    return Object.keys(n).sort((a, b) => n[b] - n[a] || a.localeCompare(b));
  }
  /* Record drawer: Details + History (who changed what) */
  function openRecord(col, rec, extras = "", preset = null) {
    const o = rec || preset || {};
    const evNames = D.events
      .slice()
      .sort((a, b) => (b.start || "").localeCompare(a.start || ""))
      .map(e => e.name);
    const fields = F[col]
      .filter(f => !(f.team && !["team", "admin"].includes(role())))
      .map(f =>
        f.k === "stockId"
          ? { ...f, opts: D.stock.map(s => s.item) }
          : f.k === "eventId"
            ? { ...f, opts: evNames }
            : f.type === "combo"
              ? { ...f, opts: pastValues(col, f.k) }
              : f
      );
    const view = { ...o };
    if (col === "print" && o.stockId) view.stockId = (D.stock.find(s => s.id === o.stockId) || {}).item || "";
    if (o.eventId) view.eventId = (evById(o.eventId) || {}).name || "";
    const html = `${rec ? `<div class="tabs-mini"><button class="on" data-tab="d">Details</button><button data-tab="h">History and notes</button></div>` : ""}
    <div data-pane="d">${rec && designTool(o.link) ? `<div class="art">${S.mode === "api" ? artEmbed(o.link) : ""}<div class="row">${openArt(o.link)}<span class="small muted">Artwork is in ${esc(designTool(o.link))}</span></div></div>` : ""}${formHtml(fields, view)}
      ${extras}
      <div class="row" style="margin-top:18px">
        ${canW() ? `<button class="btn primary" id="rec-save">${rec ? "Save changes" : "Add"}</button>` : `<span class="muted small">You can view but not change this.</span>`}
        ${rec && canW() && isHubAdmin() ? `<button class="btn ghost danger" id="rec-del" style="margin-left:auto">Delete</button>` : ""}
      </div>
      ${rec && o.updatedBy ? `<p class="signed">${o.createdBy ? `Added by ${esc(S.name(o.createdBy))}${o.createdAt ? " · " + ago(o.createdAt) : ""} — ` : ""}last change by ${esc(S.name(o.updatedBy))} · ${ago(o.updatedAt)}</p>` : rec ? `<p class="signed">Imported from the Event Materials catalogue.</p>` : ""}
    </div>
    <div data-pane="h" hidden>
      ${canW() ? `<form class="quick" id="note-form"><input type="text" name="t" placeholder="Add a note (signed with your name)" aria-label="Add a note"><button class="btn">Add</button></form>` : ""}
      <div class="feed" id="hist"><p class="muted">Loading history…</p></div>
    </div>`;
    openDrawer(rec ? o.title || o.item || COL_NAME[col] : "New " + COL_NAME[col].toLowerCase(), html, body => {
      body.querySelectorAll("[data-tab]").forEach(
        b =>
          (b.onclick = () => {
            body.querySelectorAll("[data-tab]").forEach(x => x.classList.toggle("on", x === b));
            body.querySelectorAll("[data-pane]").forEach(p => (p.hidden = p.dataset.pane !== b.dataset.tab));
          })
      );
      const form = body.querySelector("#rec-form");
      form.onsubmit = e => {
        e.preventDefault();
        body.querySelector("#rec-save")?.click();
      };
      body.querySelector("#rec-save")?.addEventListener("click", async () => {
        if (!form.reportValidity()) return;
        const vals = readForm(form, fields);
        if (col === "print") vals.stockId = (D.stock.find(s => s.item === vals.stockId) || {}).id || "";
        if ("eventId" in vals) vals.eventId = (D.events.find(e => e.name === vals.eventId) || {}).id || "";
        if (vals.materials) vals.materials = codesIn(vals.materials).join(", ") || vals.materials;
        const doc = { ...(rec ? { id: rec.id } : {}), ...vals };
        if (col === "tasks" && !doc.status) doc.status = "To do";
        if (col === "requests" && !doc.status) doc.status = "New";
        if (col === "print" && !doc.status) doc.status = "To print";
        if (col === "events" && !doc.status) doc.status = "Planning";
        if (col === "social" && !rec) {
          doc.status ||= "Idea";
          doc.maker ||= byFocus("maker");
          doc.approver ||= byFocus("approver");
          doc.owner ||= byFocus("social");
        }
        await guard(saveWithSideEffects(col, doc, rec), rec ? "Saved" : "Added");
        closeDrawer();
      });
      body.querySelector("#rec-del")?.addEventListener("click", e => {
        const b = e.currentTarget;
        if (b.dataset.sure) {
          guard(S.remove(col, rec), "Deleted");
          closeDrawer();
        } else {
          b.dataset.sure = "1";
          b.textContent = "Tap again to delete";
        }
      });
      body.querySelector("#rel-task")?.addEventListener("click", async () => {
        const t = {
          title: rec.title,
          section: "Priorities",
          status: "To do",
          priority: "Normal",
          notes: `From ${rec.requester || "a request"} (${rec.type || "request"}). ${rec.details || ""}`.trim(),
          due: rec.neededBy || "",
          requestId: rec.id,
        };
        await guard(S.save("tasks", t), "Design job created");
        await guard(S.save("requests", { id: rec.id, status: "Accepted" }));
        closeDrawer();
      });
      body.querySelector("#adj-form")?.addEventListener("submit", async e => {
        e.preventDefault();
        const n = Number(e.target.elements.n.value),
          why = e.target.elements.why.value.trim();
        if (!n) return;
        await guard(adjustStock(rec, n, why), "Stock updated");
        closeDrawer();
      });
      body.querySelector("#reorder")?.addEventListener("click", async () => {
        await guard(
          S.save("print", {
            item: rec.item,
            category: "",
            status: "To print",
            qty: "",
            stockId: rec.id,
            notes: "Reorder: stock at " + (rec.onHand ?? 0),
          }),
          "Added to print list"
        );
        closeDrawer();
      });
      if (!rec) return null;
      const note = body.querySelector("#note-form");
      if (note)
        note.onsubmit = async e => {
          e.preventDefault();
          const t = note.elements.t.value.trim();
          if (!t) return;
          note.reset();
          await guard(S.comment(col, rec, t));
        };
      return S.history(rec.id, async items => {
        const h = body.querySelector("#hist");
        if (!h) return;
        if (!items) {
          h.innerHTML = `<p class="muted">History isn't available right now.</p>`;
          return;
        }
        await S.resolveNames(items.map(i => i.by));
        h.innerHTML = items.length ? items.map(evHtml).join("") : `<p class="muted">No changes yet.</p>`;
      });
    });
  }

  /* Hand-off: a status change passes the item to the next person, who sees it under "Passed to you" */
  function handoff(col, doc, prev) {
    const map = (C.handoff || {})[col] || {};
    const st = doc.status;
    const manual = "nextUp" in doc && doc.nextUp !== ((prev && prev.nextUp) || "");
    if (manual) {
      doc.passedBy = doc.nextUp ? S.me.name || "" : "";
      doc.passedAt = doc.nextUp ? new Date().toISOString() : "";
      return doc;
    }
    if (!st || (prev && prev.status === st)) return doc;
    const rule = map[st],
      all = { ...(prev || {}), ...doc };
    let who = rule && rule[0] === "@" ? all[rule.slice(1)] : rule;
    if (["Done", "Posted", "Delivered", "Cancelled"].includes(st)) who = "";
    if (who === undefined) return doc;
    if (who !== (prev && prev.nextUp) || !prev) {
      doc.nextUp = who || "";
      doc.passedBy = who ? S.me.name || "" : "";
      doc.passedAt = who ? new Date().toISOString() : "";
    }
    return doc;
  }
  async function saveWithSideEffects(col, doc, prev) {
    doc = handoff(col, doc, prev);
    await S.save(col, doc);
    if (doc.nextUp && (!prev || prev.nextUp !== doc.nextUp)) toast("Passed to " + doc.nextUp);
    // a delivered print job books its quantity into stock, once
    if (col === "print" && doc.status === "Delivered" && doc.stockId && Number(doc.qty) > 0 && !(prev && prev.booked)) {
      const s = D.stock.find(x => x.id === doc.stockId);
      if (s) {
        await adjustStock(s, Number(doc.qty), "Delivered from print: " + (doc.item || ""));
        const id = doc.id || (D.print.find(p => p.item === doc.item && p.status === "Delivered") || {}).id;
        if (id) await S.save("print", { id, booked: true, delivered: doc.delivered || today() });
      }
    }
  }
  async function adjustStock(s, n, why) {
    const next = Math.max(0, Number(s.onHand || 0) + n);
    await S.save("stock", { id: s.id, onHand: next });
    await S.comment("stock", s, `${n > 0 ? "+" : ""}${n} → ${next}${why ? " · " + why : ""}`);
  }

  /* ── Activity line ───────────────────────────────── */
  const LABEL = {
    date: "goes out",
    channel: "channel",
    maker: "made by",
    approver: "sign-off",
    approvedBy: "signed off by",
    caption: "caption",
    title: "title",
    section: "section",
    status: "status",
    owner: "owner",
    priority: "priority",
    due: "due",
    waitingOn: "waiting on",
    notes: "notes",
    qty: "qty",
    onHand: "on hand",
    reorderAt: "reorder level",
    item: "item",
    printer: "printer",
    cost: "cost",
    ordered: "ordered",
    delivered: "delivered",
    category: "category",
    version: "version",
    location: "location",
  };
  function evHtml(a) {
    const who = S.name(a.by);
    const what =
      a.action === "comment"
        ? `<div class="chg">“${esc(a.text)}”</div>`
        : a.action === "updated"
          ? `<div class="chg">${(a.changes || [])
              .slice(0, 4)
              .map(
                c =>
                  `${esc(LABEL[c.f] || c.f)}: ${c.from !== "" ? `<s>${esc(String(c.from).slice(0, 40))}</s> → ` : ""}${esc(String(c.to).slice(0, 60))}`
              )
              .join(" · ")}</div>`
          : "";
    const verb = { created: "added", updated: "changed", deleted: "deleted", comment: "noted on" }[a.action] || a.action;
    return `<div class="ev"><span class="who" title="${esc(who)}">${esc(initials(who))}</span><div><b>${esc(who)}</b> ${verb} <a href="#" data-open="${esc(a.entity)}:${esc(a.entityId)}">${esc(a.label || COL_NAME[a.entity] || "an item")}</a> <span class="when">· ${ago(a.at)}</span>${what}</div></div>`;
  }

  /* ── Views ───────────────────────────────────────── */
  const title = (thin, med, p) => `<div class="title"><h1>${esc(thin)} <b>${esc(med)}</b></h1>${p ? `<p>${p}</p>` : ""}</div>`;
  const V = {};

  /* ── Who is looking, and what their Overview is about ── */
  const byFocus = f => ((C.people || []).find(p => p.focus === f) || {}).name || "";
  const personFor = name => {
    const n = String(name || "").toLowerCase();
    return (C.people || []).find(
      p =>
        n &&
        (n === p.name.toLowerCase() || n.startsWith(p.name.toLowerCase().split(" ")[0] + " ") || n === p.name.toLowerCase().split(" ")[0])
    );
  };
  function viewer() {
    if (state.overviewFor) {
      const p = (C.people || []).find(x => x.name === state.overviewFor);
      if (p) return p;
    }
    const asMarketing = (S.mode === "api" ? S.me.role : state.as) === "marketing";
    return personFor(S.me.name) || { name: S.me.name === "You" ? "" : S.me.name, focus: asMarketing ? "lead" : "design", role: "" };
  }
  const isMine = (who, p) => !!who && !!p.name && (who === p.name || (p.short && who === p.short));
  const mentions = (txt, p) =>
    !!p.name &&
    new RegExp(
      `\\b(${[p.name, p.name.split(" ")[0], p.short]
        .filter(Boolean)
        .map(x => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
        .join("|")})\\b`,
      "i"
    ).test(txt || "");
  const inDays = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  const social = () => D.social.slice().sort((a, b) => ((a.date || "9") > (b.date || "9") ? 1 : -1));
  const SOCIAL_CHIP = {
    Idea: "mute",
    Briefed: "",
    "In design": "blue",
    "Ready for sign-off": "hot",
    "Changes needed": "warn",
    Approved: "good",
    Scheduled: "blue",
    Posted: "good",
  };
  function postItem(p, actions) {
    const late = p.date && p.date < today() && !["Posted", "Scheduled"].includes(p.status);
    return `<div class="item" data-open="social:${esc(p.id)}"><span class="who" title="${esc(p.channel || "")}">${esc(initials(p.channel || "S"))}</span>
    <div><div class="t">${esc(p.title)}</div><div class="s">${esc([p.channel, p.brand, p.maker && "made by " + p.maker].filter(Boolean).join(" · "))}</div>${actions ? `<div class="row acts">${actions}</div>` : ""}</div>
    <div class="row">${links(p)}${openArt(p.link, true)}<span class="chip ${SOCIAL_CHIP[p.status] || ""}">${esc(p.status || "Idea")}</span>${p.date ? `<span class="chip ${late ? "bad" : "mute"}">${esc(fmtDate(p.date))}</span>` : ""}</div></div>`;
  }
  const signButtons = (col, id) =>
    `<button class="btn primary" data-signoff="${esc(col)}:${esc(id)}">Sign off</button><button class="btn" data-sendback="${esc(col)}:${esc(id)}">Changes</button>`;
  const statLink = (n, label, sub, href, cls = "") =>
    `<a class="stat" href="#${href}"><span class="drop ${cls}">${n}</span><span><b>${esc(label)}</b>${esc(sub)}</span></a>`;
  const listOr = (items, fn, empty) =>
    items.length ? `<div class="list">${items.map(fn).join("")}</div>` : `<div class="empty">${esc(empty)}</div>`;
  const feed = (n = 10, filter) =>
    `<div class="feed">${
      D.activity
        .filter(filter || (() => true))
        .slice(0, n)
        .map(evHtml)
        .join("") || `<div class="empty">Changes will appear here, signed by whoever made them.</div>`
    }</div>`;

  function passedToYou(p) {
    if (!p.name) return "";
    const open = x => !["Done", "Posted", "Delivered", "Cancelled", "Picked up"].includes(x.status);
    const items = [
      ["tasks", D.tasks, "title"],
      ["social", D.social, "title"],
      ["print", D.print, "item"],
      ["translations", D.translations || [], "title"],
    ].flatMap(([col, arr, k]) => arr.filter(x => open(x) && isMine(x.nextUp, p)).map(x => ({ col, x, t: x[k] })));
    if (!items.length) return "";
    const lab = { tasks: "Design job", social: "Social post", print: "Print", translations: "Translation" };
    return `<section class="card tint" style="margin-top:18px"><h2>Passed to you <span class="muted small">${items.length}</span></h2><div class="list">${items.map(({ col, x, t }) => `<div class="item" ${col === "translations" ? `data-tjob="${esc(x.id)}"` : `data-open="${col}:${esc(x.id)}"`}><span class="who">${esc(initials(x.passedBy || "?"))}</span><div><div class="t">${esc(t || "Untitled")}</div><div class="s">${esc([lab[col], x.status, x.passedBy && "from " + x.passedBy, x.passedAt && ago(x.passedAt), x.due && "due " + fmtDate(x.due)].filter(Boolean).join(" · "))}</div></div></div>`).join("")}</div></section>`;
  }
  function overviewHead(p, line) {
    const hour = new Date().getHours(),
      greet = hour < 12 ? "Good morning," : hour < 18 ? "Good afternoon," : "Good evening,";
    return (
      `<div class="spread" style="align-items:flex-start">${title(greet, p.name || "here's the studio", line)}
    <label class="small" style="width:220px">Overview for<select id="overview-for"><option value="">Me${S.me.name && S.me.name !== "You" ? " (" + esc(S.me.name) + ")" : ""}</option>${(
      C.people || []
    )
      .filter(x => x.name !== S.me.name)
      .map(x => `<option${state.overviewFor === x.name ? " selected" : ""}>${esc(x.name)}</option>`)
      .join("")}</select></label></div>` + passedToYou(p)
    );
  }
  const O = {};
  O.design = p => {
    const mine = openJobs()
      .filter(t => isMine(t.owner, p))
      .sort((a, b) => ((a.due || "9") > (b.due || "9") ? 1 : -1));
    const pri = openJobs().filter(t => t.section === "Priorities" || t.priority === "High");
    const waiting = openJobs().filter(t => (t.status === "Waiting" || t.waitingOn) && (!p.name || isMine(t.owner, p)));
    const inPrint = D.print.filter(x => !isDone(x) && x.status !== "Halted");
    return (
      overviewHead(p, `${pl(mine.length, "open job")} with your name on, ${pl(newReqs().length, "new request")} from sales.`) +
      `<div class="stats">${statLink(mine.length, "Your jobs", "open", "jobs")}${statLink(pri.length, "Priorities", "studio-wide", "jobs", "t60")}${statLink(waiting.length, "Waiting", "on someone else", "jobs", "t25")}${statLink(newReqs().length, "New requests", "to triage", "requests", newReqs().length ? "hot" : "t25")}${statLink(inPrint.length, "In print", "not yet delivered", "print", "t60")}</div>
    <h2>Print pipeline</h2>${pipeHtml()}
    <div class="grid g2" style="margin-top:30px"><section><h2>Your jobs <button class="btn ghost small" data-printtodo="me" style="margin-left:8px">Print</button></h2>${
      mine.length
        ? C.sections
            .map(sec => {
              const its = mine.filter(t => (t.section || "Priorities") === sec);
              return its.length
                ? `<h3 class="subsec">${esc(sec)} <span class="muted small">${its.length}</span></h3><div class="list">${its.map(jobItem).join("")}</div>`
                : "";
            })
            .join("")
        : `<div class="empty">Nothing with your name on.</div>`
    }
      <h2 style="margin-top:28px">Priorities</h2>${listOr(
        pri.filter(t => !mine.includes(t)),
        jobItem,
        "No other priorities."
      )}</section>
      <section><h2>Waiting on others</h2>${listOr(waiting, jobItem, "Nothing on hold.")}<h2 style="margin-top:28px">Latest changes <a href="#activity" style="font:500 13px var(--font-body);margin-left:8px">See all →</a></h2>${feed(8)}</section></div>`
    );
  };
  O.social = p => {
    const posts = social(),
      next = posts.filter(x => x.date && x.date >= today() && x.date <= inDays(14));
    const ideas = posts.filter(x => ["Idea", "Briefed"].includes(x.status)),
      waitingMake = posts.filter(x => ["Briefed", "In design", "Changes needed"].includes(x.status)),
      waitingSign = posts.filter(x => x.status === "Ready for sign-off");
    const postedMonth = posts.filter(x => x.status === "Posted" && (x.date || "").slice(0, 7) === today().slice(0, 7));
    const digitalReqs = D.requests.filter(r => r.type === "Digital / social" && !["Done", "Declined"].includes(r.status));
    return (
      overviewHead(p, `${pl(next.length, "post")} planned for the next two weeks.`) +
      `<div class="stats">${statLink(next.length, "Next 14 days", "posts planned", "social")}${statLink(ideas.length, "Ideas", "to brief", "social", "t25")}${statLink(waitingMake.length, "Being made", "with " + (byFocus("maker") || "the maker"), "social", "t60")}${statLink(waitingSign.length, "Sign-off", "with " + (byFocus("approver") || "the approver"), "social", waitingSign.length ? "hot" : "t25")}${statLink(postedMonth.length, "Posted", "this month", "social", "t60")}</div>
    <div class="grid g2"><section><h2>Coming up</h2>${listOr(next, x => postItem(x), "Nothing planned for the next two weeks.")}
      <h2 style="margin-top:28px">Ideas to brief</h2>${listOr(ideas, x => postItem(x), "No ideas waiting.")}
      ${canW() ? `<form class="quick" data-quick-social style="margin-top:10px"><input type="text" name="t" placeholder="Add a post idea…" aria-label="Add a post idea"><button class="btn">Add</button></form>` : ""}</section>
      <section><h2>In progress, later on</h2>${listOr(
        [...waitingMake, ...waitingSign].filter(x => !next.includes(x)),
        x => postItem(x),
        "Everything in progress is in Coming up."
      )}
      <h2 style="margin-top:28px">Latest on social</h2>${feed(8, a => a.entity === "social")}
      ${digitalReqs.length ? `<h2 style="margin-top:28px">Digital requests from sales</h2><div class="list">${digitalReqs.map(r => `<div class="item" data-open="requests:${esc(r.id)}"><span class="who">${esc(initials(r.requester || "R"))}</span><div><div class="t">${esc(r.title)}</div><div class="s">${esc(r.requester || "")}</div></div><span class="chip">${esc(r.status)}</span></div>`).join("")}</div>` : ""}</section></div>`
    );
  };
  O.maker = p => {
    const posts = social().filter(x => !p.name || !x.maker || isMine(x.maker, p));
    const toMake = posts.filter(x => ["Briefed", "In design"].includes(x.status)),
      back = posts.filter(x => x.status === "Changes needed"),
      withAC = posts.filter(x => x.status === "Ready for sign-off");
    const week = toMake.concat(back).filter(x => x.date && x.date <= inDays(7));
    return (
      overviewHead(p, `${pl(toMake.length + back.length, "post")} to make${week.length ? `, ${week.length} going out this week` : ""}.`) +
      `<div class="stats">${statLink(toMake.length, "To make", "briefed for you", "social")}${statLink(back.length, "Changes", "sent back", "social", back.length ? "hot" : "t25")}${statLink(withAC.length, "With " + (byFocus("approver").split(" ")[0] || "sign-off"), "awaiting sign-off", "social", "t60")}${statLink(week.length, "This week", "due out", "social", "t25")}</div>
    <div class="grid g2"><section><h2>Sent back for changes</h2>${listOr(back, x => postItem(x), "Nothing sent back.")}
      <h2 style="margin-top:28px">To make</h2>${listOr(toMake, x => postItem(x, canW() ? `<button class="btn" data-ready="${esc(x.id)}">Send for sign-off</button>` : ""), "Nothing briefed yet.")}</section>
      <section><h2>Awaiting sign-off</h2>${listOr(withAC, x => postItem(x), "Nothing waiting.")}</section></div>`
    );
  };
  O.approver = p => {
    const posts = social().filter(x => x.status === "Ready for sign-off" && (!x.approver || isMine(x.approver, p)));
    const jobs = openJobs().filter(
      t => (isMine(t.approver, p) && t.status === "In review") || (t.status !== "Done" && mentions(t.waitingOn, p))
    );
    const signed = D.activity.filter(
      a =>
        a.action === "comment" &&
        /^Signed off/.test(a.text || "") &&
        a.at >= inDays(-7) &&
        (!p.name || S.name(a.by).toLowerCase().startsWith(p.name.split(" ")[0].toLowerCase()))
    );
    return (
      overviewHead(
        p,
        posts.length + jobs.length
          ? `${pl(posts.length + jobs.length, "item")} waiting for your sign-off.`
          : "Nothing waiting for your sign-off."
      ) +
      `<div class="stats">${statLink(posts.length, "Social posts", "to sign off", "social", posts.length ? "hot" : "t25")}${statLink(jobs.length, "Copy and design", "to sign off", "jobs", jobs.length ? "hot" : "t25")}${statLink(signed.length, "Signed off", "last 7 days", "activity", "t60")}</div>
    <div class="grid g2"><section><h2>Social posts</h2>${listOr(posts, x => postItem(x, canW() ? signButtons("social", x.id) : ""), "No posts waiting.")}</section>
      <section><h2>Copy and design</h2>${listOr(jobs, t => jobItem(t, canW() ? signButtons("tasks", t.id) : ""), "No design jobs waiting.")}
      <h2 style="margin-top:28px">Recently signed off</h2>${signed.length ? `<div class="feed">${signed.slice(0, 8).map(evHtml).join("")}</div>` : `<div class="empty">Nothing signed off this week.</div>`}</section></div>`
    );
  };
  O.lead = p => {
    const upcoming = D.events.filter(isUpcoming).sort((a, b) => (a.start || "9").localeCompare(b.start || "9"));
    const events = openJobs().filter(t => t.section === "Events" && !t.eventId),
      evReqs = D.requests.filter(r => r.type === "Event materials" && !["Done", "Declined"].includes(r.status));
    const holdups = openJobs().filter(t => t.section === "Hold-ups" || /decision/i.test(t.waitingOn || ""));
    const next = social().filter(x => x.date && x.date >= today() && x.date <= inDays(14));
    const spend = D.print
      .filter(x => x.status === "Delivered" && (x.delivered || "").slice(0, 4) === today().slice(0, 4))
      .reduce((s, x) => s + (Number(x.cost) || 0), 0);
    const people = (C.people || []).map(x => ({
      x,
      n:
        openJobs().filter(t => isMine(t.owner, x)).length +
        D.social.filter(
          s =>
            !["Posted", "Approved", "Scheduled"].includes(s.status) &&
            (isMine(s.maker, x) || (x.focus === "approver" && s.status === "Ready for sign-off"))
        ).length,
    }));
    const max = Math.max(1, ...people.map(q => q.n));
    return (
      overviewHead(
        p,
        `${pl(events.length + evReqs.length, "event item")} in progress, ${pl(holdups.length, "hold-up")} that may need you.`
      ) +
      `<div class="stats">${statLink(upcoming.length, "Events", "coming up", "events")}${statLink(holdups.length, "Hold-ups", "may need a decision", "jobs", holdups.length ? "hot" : "t25")}${statLink(openJobs().length, "Design jobs", "open", "jobs", "t60")}${statLink(next.length, "Social", "next 14 days", "social", "t60")}<span class="stat"><span class="drop t25">£${spend >= 1000 ? Math.round(spend / 100) / 10 + "k" : Math.round(spend)}</span><span><b>Print spend</b>this year</span></span></div>
    <div class="grid g2"><section><h2>Coming up</h2>${upcoming.length ? `<div class="ev-list">${upcoming.slice(0, 6).map(eventCard).join("")}</div>` : `<div class="empty">No events planned. Add one under Events.</div>`}
      <h2 style="margin-top:28px">Other event work</h2>${listOr([...evReqs.map(r => ({ r })), ...events.map(t => ({ t }))], o => (o.t ? jobItem(o.t) : `<div class="item" data-open="requests:${esc(o.r.id)}"><span class="who">${esc(initials(o.r.region || "EV"))}</span><div><div class="t">${esc(o.r.event || o.r.title)}</div><div class="s">Kit request · ${esc(o.r.status)}${o.r.neededBy ? " · needed " + esc(fmtDate(o.r.neededBy)) : ""}</div></div><span class="chip ${o.r.pack ? "good" : "mute"}">${esc(o.r.pack || "Not packed")}</span></div>`), "No events in progress.")}
      <h2 style="margin-top:28px">Hold-ups</h2>${listOr(holdups, jobItem, "Nothing held up.")}</section>
      <section><h2>The team</h2><div class="bars">${people.map(q => `<div class="bar"><span>${esc(q.x.name)}<small>${esc(q.x.role || "")}</small></span><i><b style="width:${Math.round((q.n / max) * 100)}%"></b></i><em>${q.n}</em></div>`).join("")}</div>
      <p class="small muted">Open design jobs and social posts in each person's hands.</p>
      <h2 style="margin-top:28px">Social: next two weeks</h2>${listOr(next, x => postItem(x), "Nothing planned.")}
      <h2 style="margin-top:28px">Latest changes <a href="#activity" style="font:500 13px var(--font-body);margin-left:8px">See all →</a></h2>${feed(8)}</section></div>`
    );
  };
  V.home = () => {
    const p = viewer();
    return (O[p.focus] || O.design)(p);
  };

  /* Social media planner */
  V.social = () => {
    const posts = social().filter(x => match(x, "title", "caption", "campaign", "channel"));
    const days = [...Array(14)].map((_, i) => inDays(i));
    const head =
      title(
        "Social",
        "media",
        `Plan, make and sign off posts. ${esc(byFocus("social"))} plans, ${esc(byFocus("maker"))} makes, ${esc(byFocus("approver"))} signs off; every step is signed with a name.`
      ) +
      `<div class="spread"><div class="seg" role="group" aria-label="Layout"><button data-sm="board" class="${state.socialMode !== "weeks" ? "on" : ""}">Board</button><button data-sm="weeks" class="${state.socialMode === "weeks" ? "on" : ""}">Next two weeks</button></div>${canW() ? `<button class="btn primary" data-new="social">New post</button>` : ""}</div>`;
    if (state.socialMode === "weeks")
      return (
        head +
        `<div class="cal">${days
          .map(d => {
            const items = posts.filter(x => x.date === d);
            return `<div class="day${d === today() ? " today" : ""}"><b>${esc(new Date(d + "T12:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }))}</b>${items.map(x => `<div class="post" data-open="social:${esc(x.id)}"><span>${esc(x.channel || "")}</span>${esc(x.title)}<em class="chip ${SOCIAL_CHIP[x.status] || ""}">${esc(x.status)}</em></div>`).join("")}</div>`;
          })
          .join("")}</div>`
      );
    return (
      head +
      `<div class="board">${C.socialStatuses
        .map(s => {
          const items = posts.filter(x => (x.status || "Idea") === s);
          return `<div class="col" data-drop-social="${esc(s)}"><h3>${esc(s)}<span>${items.length}</span></h3>${items.map(x => `<div class="job" draggable="true" data-drag="${esc(x.id)}" data-open="social:${esc(x.id)}"><div class="t">${esc(x.title)}</div><div class="meta">${x.channel ? `<span class="chip">${esc(x.channel)}</span>` : ""}${links(x)}${openArt(x.link, true)}${x.date ? `<span>${esc(fmtDate(x.date))}</span>` : ""}${x.maker ? `<span class="who" style="margin-left:auto" title="${esc(x.maker)}">${esc(initials(x.maker))}</span>` : ""}</div></div>`).join("")}</div>`;
        })
        .join("")}</div>`
    );
  };

  function pipeHtml() {
    const st = C.printStatuses.filter(
      s =>
        !(C.printDone || []).includes(s) &&
        (D.print.some(p => p.status === s) || ["To print", "Approved", "Ordered", "Delivered"].includes(s))
    );
    return `<div class="pipe">${st
      .map(s => {
        const n = D.print.filter(p => p.status === s).length;
        return `<a href="#print" data-pf="${esc(s)}" class="${n ? "has" : ""}${s === "Ordered" && n ? " now" : ""}${(s === "Halted" || s === "Problem (ongoing)") && n ? " halt" : ""}"><em>${n}</em><i></i>${esc(s)}</a>`;
      })
      .join("")}</div>`;
  }

  function jobItem(t, actions) {
    const late = t.due && t.due < today() && t.status !== "Done";
    return `<div class="item" data-open="tasks:${esc(t.id)}">
    <button class="tick${t.status === "Done" ? " on" : ""}" data-done="${esc(t.id)}" aria-label="Mark ${esc(t.title)} done">${t.status === "Done" ? "✓" : ""}</button>
    <div><div class="t">${esc(t.title)}</div><div class="s">${[t.status, t.waitingOn && "waiting on " + t.waitingOn, t.updatedBy && "changed by " + S.name(t.updatedBy) + " " + ago(t.updatedAt)].filter(Boolean).map(esc).join(" · ")}</div>${typeof actions === "string" && actions ? `<div class="row acts">${actions}</div>` : ""}</div>
    <div class="row">${links(t)}${openArt(t.link, true)}${t.priority === "High" ? `<span class="chip hot">Priority</span>` : ""}${t.due ? `<span class="chip ${late ? "bad" : "mute"}">${esc(fmtDate(t.due))}</span>` : ""}${t.owner ? `<span class="who" title="${esc(t.owner)}">${esc(initials(t.owner))}</span>` : ""}</div>
  </div>`;
  }

  V.jobs = () => {
    const list = D.tasks.filter(
      t =>
        (state.showDone || t.status !== "Done") &&
        (!state.jobOwner || t.owner === state.jobOwner) &&
        match(t, "title", "notes", "waitingOn")
    );
    const head =
      title("Design", "jobs", "Everything the studio is working on. Every change is signed and kept in each job's history.") +
      `<div class="spread"><div class="row">
      <div class="seg" role="group" aria-label="Layout"><button data-jm="sections" class="${state.jobsMode === "sections" ? "on" : ""}">Sections</button><button data-jm="board" class="${state.jobsMode === "board" ? "on" : ""}">Board</button></div>
      <select id="job-owner" aria-label="Owner" style="width:auto"><option value="">Everyone</option>${opts(C.team, state.jobOwner)}</select>
      <label style="flex-direction:row;align-items:center;gap:6px;font-weight:600"><input type="checkbox" id="show-done"${state.showDone ? " checked" : ""}> Show done</label>
    </div><div class="row"><button class="btn" data-printtodo>Print to-do list</button>${canW() ? `<button class="btn primary" data-new="tasks">New job</button>` : ""}</div></div>`;
    if (state.jobsMode === "board") {
      return (
        head +
        `<div class="board">${C.taskStatuses
          .filter(s => state.showDone || s !== "Done")
          .map(s => {
            const items = list.filter(t => (t.status || "To do") === s);
            return `<div class="col" data-drop="${esc(s)}"><h3>${esc(s)}<span>${items.length}</span></h3>${items
              .map(
                t =>
                  `<div class="job${t.priority === "High" ? " p-high" : ""}" draggable="true" data-drag="${esc(t.id)}" data-open="tasks:${esc(t.id)}">
          <div class="t">${esc(t.title)}</div>
          <div class="meta">${t.section ? `<span class="chip">${esc(t.section)}</span>` : ""}${links(t)}${openArt(t.link, true)}${t.due ? `<span>${esc(fmtDate(t.due))}</span>` : ""}${t.owner ? `<span class="who" style="margin-left:auto">${esc(initials(t.owner))}</span>` : ""}</div>
          ${t.updatedBy ? `<div class="signed">${esc(S.name(t.updatedBy))} · ${ago(t.updatedAt)}</div>` : ""}</div>`
              )
              .join("")}</div>`;
          })
          .join("")}</div>`
      );
    }
    return (
      head +
      C.sections
        .map(sec => {
          const items = list
            .filter(t => (t.section || "Priorities") === sec)
            .sort(
              (a, b) => (a.status === "Done") - (b.status === "Done") || (a.priority === "High" ? -1 : 0) - (b.priority === "High" ? -1 : 0)
            );
          if (!items.length && state.q) return "";
          return `<section class="sec"><h2>${esc(sec)} <small>${items.filter(t => t.status !== "Done").length} open</small></h2>
      <div class="list">${items.map(jobItem).join("") || `<p class="muted small">Nothing here.</p>`}</div>
      ${canW() ? `<form class="quick" data-quick="${esc(sec)}"><input type="text" name="t" placeholder="Add to ${esc(sec)}…" aria-label="Add a job to ${esc(sec)}"><button class="btn">Add</button></form>` : ""}</section>`;
        })
        .join("")
    );
  };

  V.requests = () => {
    const list = D.requests
      .filter(r => match(r, "title", "details", "requester", "event"))
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    const st = { New: "hot", Accepted: "blue", "In progress": "blue", Done: "good", Declined: "mute" };
    return (
      title(
        "Incoming",
        "requests",
        "Briefs from Practitioner Support and colleagues. Turn one into a design job in one click; the requester can follow its status on their Practitioner Support page."
      ) +
      `<div class="spread"><span class="muted small">${newReqs().length} new</span>${canW() ? `<button class="btn primary" data-new="requests">Log a request</button>` : ""}</div>` +
      (list.length
        ? `<div class="scroll"><table class="stack"><thead><tr><th>Request</th><th>Type</th><th>From</th><th>Market</th><th>Needed by</th><th>Status</th></tr></thead><tbody>${list
            .map(
              r =>
                `<tr data-open="requests:${esc(r.id)}"><td><b>${esc(r.title)}</b>${r.eventId ? `<div style="margin-top:4px">${evChip(r.eventId)}</div>` : r.event ? `<div class="muted small">${esc(r.event)}</div>` : ""}</td><td>${esc(r.type)}</td><td>${esc(r.requester || S.name(r.createdBy))}</td><td>${esc(r.region)}</td><td class="num">${esc(fmtDate(r.neededBy))}</td><td><span class="chip ${st[r.status] || ""}">${esc(r.status || "New")}</span></td></tr>`
            )
            .join("")}</tbody></table></div>`
        : `<div class="empty">No requests yet. Practitioner Support send them from their page.</div>`)
    );
  };

  const CUR = { GBP: "£", EUR: "€", USD: "$", CAD: "C$", AED: "AED " };
  const money = (n, c) => (CUR[c || "GBP"] || c + " ") + Number(n).toLocaleString("en-GB", { maximumFractionDigits: n >= 100 ? 0 : 2 });
  const compact = n =>
    n >= 10000
      ? Math.round(n / 1000) + "k"
      : n >= 1000
        ? (n / 1000).toFixed(1).replace(/\.0$/, "") + "k"
        : Math.round(n).toLocaleString("en-GB");
  const delBtn = (col, id, what) =>
    isHubAdmin() && canW()
      ? `<button class="btn ghost danger" data-del="${esc(col)}|${esc(id)}" data-what="${esc(what || "this")}">Delete${what ? " " + esc(what) : ""}</button>`
      : "";
  const isDesign = () => isHubAdmin() || ["design", "admin"].includes(S.mode === "api" ? S.me.role : state.as);
  const isHubAdmin = () => (S.mode === "api" ? S.me.role === "admin" : (S.me.name || "").split(" ")[0] === (C.hubAdmin || "Gabby"));
  const isProb = p => ["Problem", "Problem (ongoing)", "Delivered with problem"].includes(p.status);
  const isDone = p => (C.printDone || ["Delivered"]).includes(p.status);
  V.print = () => {
    loadThumbs();
    const tab = state.printTab || "current";
    const st = {
      "To print": "blue",
      "Waiting for changes": "warn",
      "Design review": "warn",
      Approved: "blue",
      Quoted: "",
      Ordered: "blue",
      "Proof approved": "blue",
      Printing: "blue",
      Dispatched: "blue",
      Delivered: "good",
      "Picked up": "good",
      Problem: "bad",
      Halted: "bad",
      Cancelled: "mute",
    };
    const yr = state.printYear || today().slice(0, 4);
    const inYr = D.print.filter(p => p.ordered && p.ordered.slice(0, 4) === yr && p.status !== "Cancelled");
    const gbp = inYr.filter(p => (p.currency || "GBP") === "GBP").reduce((s, p) => s + (Number(p.cost) || 0), 0);
    const other = [...new Set(inYr.filter(p => p.currency && p.currency !== "GBP").map(p => p.currency))];
    const years = [...new Set([today().slice(0, 4), ...D.print.map(p => (p.ordered || "").slice(0, 4)).filter(Boolean)])].sort().reverse();
    const tabs = `<div class="row seg">${[
      ["current", "In progress"],
      ["log", "Print log"],
      ["quotes", "Quotes"],
      ["labels", "Supplement labels"],
      ["printers", "Printers"],
    ]
      .map(([k, l]) => `<button class="btn ${tab === k ? "primary" : "ghost"}" data-ptab="${k}">${l}</button>`)
      .join("")}</div>`;
    const row = p =>
      `<tr data-open="print:${esc(p.id)}"><td class="${thumbFor(p) ? "with-th" : ""}">${thumbFor(p) ? thumbImg(p) : ""}<span><b>${p.starred ? `<span style="color:var(--red)">★</span> ` : ""}${esc(p.item)}</b>${p.spec || p.version ? `<div class="muted small">${esc([p.spec, p.version].filter(Boolean).join(" · "))}</div>` : ""}${p.deliveryNotes ? `<div class="small" style="color:var(--red)">${esc(p.deliveryNotes)}</div>` : ""}${p.eventId || p.materials ? `<div class="row" style="margin-top:4px">${links(p)}</div>` : ""}</span></td><td>${esc(p.category)}</td><td class="num">${esc(p.qty === "" || p.qty == null ? "" : Number(p.qty).toLocaleString("en-GB"))}</td><td>${esc(p.printer)}</td><td class="num nw">${p.cost ? esc(money(p.cost, p.currency)) : ""}</td><td><span class="chip ${st[p.status] || ""}">${esc(p.status)}</span></td><td class="num nw">${esc(fmtDateY(p.ordered))}</td><td class="num nw">${esc(fmtDateY(p.delivered || p.arriveBy))}</td></tr>`;
    const table = list =>
      list.length
        ? `<div class="scroll"><table class="stack"><thead><tr><th>Product</th><th>Material</th><th class="num">Qty</th><th>Printer</th><th class="num">Cost</th><th>Status</th><th class="num">Ordered</th><th class="num">Arrives</th></tr></thead><tbody>${list.map(row).join("")}</tbody></table></div>`
        : `<div class="empty">Nothing here.</div>`;
    const stats = `<div class="stats">${statLink(inYr.length, "Orders", yr, "print", "t25")}${statLink("£" + compact(gbp), "Spent", "£" + Math.round(gbp).toLocaleString("en-GB") + (other.length ? " plus " + other.join(", ") + " orders" : ""), "print", "t60")}${statLink(compact(inYr.reduce((s, p) => s + (Number(p.qty) || 0), 0)), "Items printed", yr, "print", "t25")}${statLink(inYr.filter(isProb).length, "Problems", "late, wrong or poor quality", "print", inYr.some(isProb) ? "hot" : "t25")}</div>`;
    const head =
      title("Print", "", "Jobs on their way to the printer, and the full log of every order since October 2024.") +
      stats +
      `<div class="spread" style="margin-top:8px">${tabs}<div class="row"><select id="pr-year" aria-label="Year" style="width:auto">${years.map(y => `<option${y === yr ? " selected" : ""}>${y}</option>`).join("")}</select>${canW() ? `<button class="btn" data-new="print">Add a job to print</button><button class="btn primary" data-new="print" data-preset="order">Log an order</button>` : ""}</div></div>`;
    if (tab === "current") {
      const list = D.print
        .filter(
          p =>
            !isDone(p) && (!state.printFilter || p.status === state.printFilter) && match(p, "item", "printer", "notes", "version", "spec")
        )
        .sort(
          (a, b) =>
            (b.starred ? 1 : 0) - (a.starred ? 1 : 0) ||
            C.printStatuses.indexOf(a.status) - C.printStatuses.indexOf(b.status) ||
            (b.ordered || "").localeCompare(a.ordered || "")
        );
      return (
        head +
        pipeHtml() +
        (state.printFilter
          ? `<div class="row" style="margin:12px 0"><span class="chip blue">${esc(state.printFilter)}</span><button class="btn ghost" data-pf="">Show all</button></div>`
          : "") +
        table(list)
      );
    }
    if (tab === "quotes") return head + quotesView();
    if (tab === "labels") return head + labelsView();
    const mats = [...new Set(D.print.map(p => p.category).filter(Boolean))].sort();
    const logList = D.print
      .filter(
        p =>
          p.ordered &&
          p.ordered.slice(0, 4) === yr &&
          (!state.printMat || p.category === state.printMat) &&
          match(p, "item", "printer", "notes", "spec", "invoice", "deliveryNotes")
      )
      .sort((a, b) => (b.ordered || "").localeCompare(a.ordered || ""));
    if (tab === "log")
      return (
        head +
        `<div class="row" style="margin:12px 0"><select id="pr-mat" aria-label="Material" style="width:auto"><option value="">All materials</option>${mats.map(m => `<option${state.printMat === m ? " selected" : ""}>${esc(m)}</option>`).join("")}</select><span class="muted small">${pl(logList.length, "order")}</span></div>` +
        table(logList)
      );
    const by = {};
    inYr
      .filter(p => p.printer)
      .forEach(p => {
        const k = p.printer;
        by[k] = by[k] || { n: 0, gbp: 0, prob: 0, items: 0 };
        by[k].n++;
        by[k].items += Number(p.qty) || 0;
        if ((p.currency || "GBP") === "GBP") by[k].gbp += Number(p.cost) || 0;
        if (isProb(p)) by[k].prob++;
      });
    const rows = Object.entries(by).sort((a, b) => b[1].gbp - a[1].gbp || b[1].n - a[1].n);
    return (
      head +
      `<div class="scroll" style="margin-top:12px"><table><thead><tr><th>Printer</th><th class="num">Orders</th><th class="num">Spent (GBP)</th><th class="num">Items</th><th class="num">Problems</th></tr></thead><tbody>${rows
        .map(([k, v]) => {
          const pi = printerInfo(k) || {};
          const web = pi.website ? (/^https?:/.test(pi.website) ? pi.website : "https://" + pi.website) : "";
          return `<tr><td><b>${esc(k)}</b>${pi.country || web ? `<div class="small muted">${esc(pi.country || "")}${web ? ` · <a href="${esc(web)}" target="_blank" rel="noopener">website ↗</a>` : ""}</div>` : ""}${pi.notes ? `<div class="small muted" style="max-width:52ch;white-space:pre-line">${esc(pi.notes)}</div>` : ""}</td><td class="num">${v.n}</td><td class="num">£${Math.round(v.gbp).toLocaleString("en-GB")}</td><td class="num">${v.items.toLocaleString("en-GB")}</td><td class="num">${v.prob ? `<span class="chip bad">${v.prob}</span>` : ""}</td></tr>`;
        })
        .join("")}</tbody></table></div>
    ${(() => {
      const others = (C.printerInfo || []).filter(p => !rows.some(([k]) => printerInfo(k) === p));
      return others.length
        ? `<h2 style="margin-top:28px">Other printers <small>not used this year</small></h2><div class="list">${others
            .map(p => {
              const web = p.website ? (/^https?:/.test(p.website) ? p.website : "https://" + p.website) : "";
              return `<div class="item" style="cursor:default"><span class="who">${esc(initials(p.name))}</span><div><div class="t">${esc(p.name)}</div><div class="s">${esc(p.country || "")}${web ? ` · <a href="${esc(web)}" target="_blank" rel="noopener">website ↗</a>` : ""}</div>${p.notes ? `<div class="s" style="white-space:pre-line">${esc(p.notes)}</div>` : ""}</div></div>`;
            })
            .join("")}</div>`
        : "";
    })()}`
    );
  };

  /* ── Stock levels: "may be low" and "reorder" (banners are counted, not reordered) ── */
  // Default levels apply only to printed paper items; banners, stands, furniture and merchandise have none unless set on the item.
  const PAPER_CATS = ["Brochures & flyers", "Clinical handouts & guides", "Posters", "Price lists", "Special offer forms"];
  const isPaperStock = s => PAPER_CATS.includes(s.category) || (!s.category && /^(BR|CL|PO|PL|SO)-/.test(s.code || ""));
  const warnOf = s => (s.warnAt !== "" && s.warnAt != null ? Number(s.warnAt) : isPaperStock(s) ? Number(C.stockWarnAt || 0) : 0);
  const reorderOf = s =>
    s.reorderAt !== "" && s.reorderAt != null ? Number(s.reorderAt) : isPaperStock(s) ? Number(C.stockReorderAt || 0) : 0;
  const stockLevel = s => {
    if (s.onHand === "" || s.onHand == null) return "";
    const n = Number(s.onHand);
    if (reorderOf(s) > 0 && n <= reorderOf(s)) return "reorder";
    if (warnOf(s) > 0 && n <= warnOf(s)) return "warn";
    return "";
  };
  const levelChip = s => {
    const l = stockLevel(s);
    return l === "reorder" ? `<span class="chip hot">Reorder</span>` : l === "warn" ? `<span class="chip warn">May be low</span>` : "";
  };

  /* ── Printing quotes (imported from the quotes spreadsheet, plus any added here) ── */
  let QUOTES_FILE = null,
    quotesLoading = null;
  function loadQuotes() {
    if (!quotesLoading)
      quotesLoading = fetch("data/quotes.json")
        .then(r => (r.ok ? r.json() : []))
        .catch(() => [])
        .then(q => {
          QUOTES_FILE = q.map((x, i) => ({ id: "qf" + i, fromSheet: true, ...x }));
          render();
        });
    return quotesLoading;
  }
  const allQuotes = () => [...(QUOTES_FILE || []), ...(D.quotes || [])];
  const QSRC = x =>
    x.fromSheet
      ? x.source === "Quote history"
        ? "Printing quotes 2025–2026 spreadsheet, tab “Printing dates, quantities, prices”"
        : x.source === "0726 pricing comparison"
          ? "Printing quotes 2025–2026 spreadsheet, tab “0726 pricing comparison”"
          : x.source || "spreadsheet"
      : "Added in the hub" + (x.createdBy ? "" : "");
  function quotesView() {
    loadQuotes();
    if (!QUOTES_FILE) return `<p class="muted" style="margin-top:16px">Loading quotes…</p>`;
    const qsrc = state.quoteSrc || "latest";
    const q = allQuotes().filter(
      x =>
        (!state.quoteMat || (x.material || "Other") === state.quoteMat) &&
        (qsrc === "all" || (qsrc === "latest" ? x.source !== "Quote history" : x.source === "Quote history")) &&
        match(x, "product", "spec", "printer", "material", "priceText")
    );
    const mats = [...new Set(allQuotes().map(x => x.material || "Other"))];
    // One card per print spec (size · pages · fold), whatever the job was called; inside, one table per paper/finish
    const specOf = x => {
      const t = `${x.spec || ""} ${x.product || ""}`;
      const size = (t.match(/\b(A[0-7](?:-A[0-7])?|DL)\b/i) || [])[1] || (t.match(/(\d{2,3})\s*x\s*(\d{2,4})\s*(mm|cm)?/i) || [])[0] || "";
      const tc = t.match(/(\d+)\s*pp text plus (\d+)\s*pp cover/i),
        pp = tc ? null : t.match(/(\d+)\s*pp\b/i);
      const pages = tc ? `${+tc[1] + +tc[2]} pages (${tc[1]}pp + ${tc[2]}pp cover)` : pp ? `${pp[1]} pages` : "";
      const fold = /cross[- ]?fold/i.test(t)
        ? "cross-folded"
        : /half[- ]?fold/i.test(t)
          ? "half-folded"
          : /saddle|stapled/i.test(t)
            ? "stapled"
            : /self cover/i.test(t)
              ? "self cover"
              : "";
      const kind = /business card/i.test(t)
        ? "Business cards"
        : /roll-?up|roller|banner/i.test(t)
          ? "Banners"
          : /notebook/i.test(t)
            ? "Notebooks"
            : /folder/i.test(t)
              ? "Folders"
              : /voucher/i.test(t)
                ? "Vouchers"
                : /poster/i.test(t) || x.material === "Posters"
                  ? "Posters"
                  : "";
      const finish = (
        t.match(/bio (?:matt|gloss) lam[^,]*|velvet lam[^,]*|soft touch|matt lam(?:ination)?|gloss lam(?:ination)?|spot uv/gi) || []
      )
        .map(f => f.trim())
        .join(", ");
      const paper = (t.match(/\b(\d{2,3})\s*gsm\b|\bbond\b|\b(1[0-9]{2}|2[0-9]{2}|3[0-9]{2}|4[0-9]{2})\s*(silk|matt)\b/gi) || [])
        .slice(0, 2)
        .join(" / ");
      const key = [kind, size.toUpperCase(), pages, fold].filter(Boolean).join(" · ") || x.spec || x.product || "Other";
      return { key, variant: [paper, finish || "no lamination"].filter(Boolean).join(", ") };
    };
    const parsePrice = x => {
      if (x.price != null || !x.priceText) return x;
      const m = String(x.priceText).match(/^\s*([£€$])?\s*(\d[\d,]*(?:\.\d+)?)(?!\s*p\b|\d)/);
      if (!m || /^\s*plus/i.test(x.priceText)) return x;
      return {
        ...x,
        price: Number(m[2].replace(/,/g, "")),
        currency: m[1] === "€" ? "EUR" : m[1] === "$" ? "USD" : x.currency || "GBP",
        note: x.priceText,
      };
    };
    const cards = {};
    q.map(parsePrice)
      .filter(
        x =>
          !/^price per|^total|^unit price/i.test(x.printer || "") &&
          !(x.price == null && /not offered|n\/?a\b|not available|can.?t|unable|no quote|^-+$|^$/i.test(String(x.priceText || "").trim()))
      )
      .forEach(x => {
        const sp = specOf(x);
        (cards[sp.key] = cards[sp.key] || []).push({ ...x, _v: sp.variant });
      });
    const ckeys = Object.keys(cards).sort((a, b) => cards[b].length - cards[a].length || a.localeCompare(b));
    const filters = `<div class="row" style="margin:12px 0"><select id="q-mat" aria-label="Material" style="width:auto"><option value="">All materials</option>${opts(mats, state.quoteMat)}</select>
    <select id="q-src" aria-label="Which quotes" style="width:auto"><option value="latest"${qsrc === "latest" ? " selected" : ""}>Latest: July 2026 comparison and new quotes</option><option value="all"${qsrc === "all" ? " selected" : ""}>Latest and older quotes</option><option value="history"${qsrc === "history" ? " selected" : ""}>Older quotes only (2023 – Apr 2026)</option></select>
    <span class="muted small">${pl(ckeys.length, "print spec")} · ${pl(q.length, "quote")}</span>${canW() ? `<button class="btn primary" data-new="quotes" style="margin-left:auto">Add a quote</button>` : ""}</div>`;
    if (!ckeys.length) return filters + `<div class="empty">No quotes match.</div>`;
    const card = k => {
      const list = cards[k];
      const usedFor = [...new Set(list.map(x => (x.product || "").replace(/\s+/g, " ").trim()).filter(p => p && p !== "None"))];
      const variants = [...new Set(list.map(x => x._v))].sort(
        (a, b) => (a.includes("no lamination") ? -1 : 0) - (b.includes("no lamination") ? -1 : 0) || a.localeCompare(b)
      );
      const tables = variants
        .map(vr => {
          const rows = list.filter(x => x._v === vr);
          const qtys = [...new Set(rows.map(x => Number(x.qty) || 0))].sort((a, b) => a - b);
          const printers = [...new Set(rows.map(x => x.printer || "—"))];
          const cell = {};
          rows.forEach(x => {
            const key = (x.printer || "—") + "|" + (Number(x.qty) || 0);
            const cur = cell[key];
            if (!cur || (x.date || "") > (cur.date || "")) cell[key] = x;
          });
          const best = {};
          qtys.forEach(qt => {
            let b = null;
            printers.forEach(pr => {
              const c = cell[pr + "|" + qt];
              if (c && c.price != null && (!b || c.price < b.price)) b = c;
            });
            best[qt] = b;
          });
          const rank = pr => {
            const ps = qtys
              .map(qt => cell[pr + "|" + qt])
              .filter(c => c && c.price != null)
              .map(c => c.price / (Number(c.qty) || 1));
            return ps.length ? ps.reduce((a, b) => a + b, 0) / ps.length : 1e9;
          };
          printers.sort((a, b) => rank(a) - rank(b));
          return `<div class="qspec"><div class="qspec-h">${esc(vr.charAt(0).toUpperCase() + vr.slice(1))}</div><div class="scroll"><table class="qtable"><thead><tr><th>Printer</th>${qtys.map(qt => `<th class="num">${qt ? qt.toLocaleString("en-GB") : "—"}</th>`).join("")}</tr></thead><tbody>
        ${printers
          .map(
            pr =>
              `<tr><td><b>${esc(pr)}</b></td>${qtys
                .map(qt => {
                  const c = cell[pr + "|" + qt];
                  if (!c) return `<td class="num muted">–</td>`;
                  const isB = best[qt] === c && printers.length > 1;
                  return `<td class="num${isB ? " qbest" : ""}"${c.fromSheet ? (canW() ? ` data-qupd="${esc(JSON.stringify({ product: c.product || "", material: c.material || "", spec: c.spec || "", qty: c.qty || "", printer: c.printer || "", currency: c.currency || "GBP" }))}" style="cursor:pointer"` : "") : ` data-open="quotes:${esc(c.id)}" style="cursor:pointer"`} title="${esc([c.product, c.spec, c.note, c.date && fmtDateY(c.date), QSRC(c), canW() && "click to update"].filter(Boolean).join(" · "))}">${c.price != null ? esc(money(c.price, c.currency)) : esc(c.priceText || "")}${c.price != null && c.qty ? `<small>${esc(money(1, c.currency).replace(/[\d.,]+/, "") + (c.price / c.qty).toFixed(2))} each</small>` : ""}</td>`;
                })
                .join("")}</tr>`
          )
          .join("")}</tbody></table></div></div>`;
        })
        .join("");
      const dates = list
        .map(x => x.date)
        .filter(Boolean)
        .sort();
      const srcs = [...new Set(list.map(x => QSRC(x)))];
      return `<section class="qprod"><div class="qprod-h"><div><b>${esc(k)}</b>${usedFor.length ? `<span class="muted small">Quoted for: ${esc(usedFor.slice(0, 8).join(" · "))}${usedFor.length > 8 ? ` and ${usedFor.length - 8} more` : ""}</span>` : ""}</div><span class="muted small">${esc(dates.length ? (dates[0] === dates[dates.length - 1] ? fmtDateY(dates[0]) : fmtDateY(dates[0]) + " – " + fmtDateY(dates[dates.length - 1])) : "")}</span></div>${tables}<p class="small muted" style="margin:10px 0 4px">From: ${esc(srcs.join("; "))}</p>${canW() ? `<button class="btn ghost small" data-qupd="${esc(JSON.stringify({ product: (list[0].product || "").trim(), material: list[0].material || "", spec: list[0].spec || "", currency: "GBP" }))}">Add a quote for this spec</button>` : ""}</section>`;
    };
    return (
      filters +
      `<p class="small muted">Click any price to update it with a new quote (the newest one shows). Quotes are grouped by what's being printed (size, pages, folding), so jobs with the same spec sit together even if they had different names. Green is the cheapest for that quantity; printers are listed cheapest first. Hover a price to see the job, full spec and date.</p><div class="qprods">${ckeys.slice(0, 80).map(card).join("")}</div>${ckeys.length > 80 ? `<p class="muted small">Showing 80 of ${ckeys.length}. Search or pick a material to narrow it down.</p>` : ""}`
    );
  }

  /* ── Supplement labels (from the label log) ── */
  function labelsView() {
    const list = (D.labels || [])
      .filter(l => match(l, "supplement", "country", "language", "size", "notes"))
      .sort((a, b) => (a.supplement || "").localeCompare(b.supplement || "") || (a.country || "").localeCompare(b.country || ""));
    return (
      `<div class="spread" style="margin:12px 0"><span class="muted small">${pl(list.length, "label")} · artwork version, size and when each was last printed</span>${canW() ? `<button class="btn primary" data-new="labels">Add a label</button>` : ""}</div>` +
      (list.length
        ? `<div class="scroll"><table class="stack"><thead><tr><th>Supplement</th><th>Market</th><th>Version</th><th>Size</th><th>Updated</th><th>Last printed</th><th class="num">Qty</th><th class="num">Price</th><th></th></tr></thead><tbody>${list
            .map(l => {
              return `<tr data-open="labels:${esc(l.id)}"><td><b>${esc(l.supplement)}</b>${l.notes ? `<div class="small" style="color:#c35a22">${esc(l.notes).replace(/https?:\/\/[^\s<]+/g, u => `<a href="${u}" target="_blank" rel="noopener" data-art>file ↗</a>`)}</div>` : ""}</td><td>${esc([l.country, l.language].filter(Boolean).join(" · "))}</td><td>${esc(l.version || "")}</td><td class="nw">${esc(l.size || "")}</td><td class="nw">${esc(l.updated || "")}</td><td class="nw">${esc(l.lastPrinted || "")}</td><td class="num">${l.qty ? esc(Number(l.qty).toLocaleString("en-GB")) : ""}</td><td class="num">${l.price ? esc(money(l.price, "GBP")) : ""}</td><td class="nw">${safeUrl(l.artwork) ? `<a href="${esc(l.artwork)}" target="_blank" rel="noopener" data-art>Artwork ↗</a>` : ""}</td></tr>`;
            })
            .join("")}</tbody></table></div>`
        : `<div class="empty">No labels yet.</div>`)
    );
  }
  const printerInfo = n =>
    (C.printerInfo || []).find(
      p =>
        p.name.toLowerCase() === String(n || "").toLowerCase() ||
        p.name.toLowerCase().startsWith(String(n || "").toLowerCase() + " ") ||
        String(n || "")
          .toLowerCase()
          .startsWith(p.name.toLowerCase())
    );

  /* ── Event materials request (goes to the studio, and by email to the events inbox) ── */
  function openEventRequest(evId) {
    const up = D.events.filter(isUpcoming).sort((a, b) => (a.start || "9").localeCompare(b.start || "9"));
    const ev = evById(evId);
    const fields = [
      { k: "event", label: "Event", type: "combo", opts: up.map(e => e.name), req: true, full: true },
      { k: "requester", label: "Your name" },
      { k: "neededBy", label: "Needed by", type: "date" },
      { k: "region", label: "Market / language", type: "select", opts: C.regions },
      { k: "qty", label: "Delegates or quantity", type: "number" },
      { k: "details", label: "What do you need? Banners, brochures, offer sheets, languages, delivery address", type: "textarea" },
    ];
    const to = C.eventRequestEmail || C.requestEmail || "";
    openDrawer(
      "Request event materials",
      `<p class="small muted">Goes to the studio's request list${to ? ` and to ${esc(to)}` : ""}. You'll see its status on the Practitioner Support page.</p>${formHtml(fields, { event: ev ? ev.name : "", requester: S.me.name !== "You" ? S.me.name : "" })}
    <div class="row" style="margin-top:16px"><button class="btn primary" id="evreq-send">Send request</button></div><div id="evreq-done"></div>`,
      body => {
        body.querySelector("#evreq-send").onclick = async () => {
          const form = body.querySelector("#rec-form");
          if (!form.reportValidity()) return;
          const v = readForm(form, fields);
          const match = D.events.find(e => e.name === v.event);
          const doc = {
            title: "Event materials: " + v.event,
            type: "Event materials",
            status: "New",
            event: v.event,
            eventId: match ? match.id : "",
            requester: v.requester,
            neededBy: v.neededBy,
            region: v.region,
            qty: v.qty,
            details: v.details,
          };
          try {
            await S.save("requests", doc);
          } catch (e) {
            toast("Couldn't send: " + (e.message || "try again"));
            return;
          }
          const subject = `Event materials request: ${v.event}`;
          const text = [
            `Event: ${v.event}`,
            v.neededBy && `Needed by: ${fmtDateY(v.neededBy)}`,
            v.region && `Market: ${v.region}`,
            v.qty && `Delegates / quantity: ${v.qty}`,
            "",
            v.details || "",
            "",
            `From: ${v.requester || S.me.name}`,
          ]
            .filter(x => x !== false && x != null)
            .join("\n");
          const mail = to ? `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}` : "";
          body.querySelector("#evreq-send").remove();
          body.querySelector("#evreq-done").innerHTML =
            `<div class="card tint" style="margin-top:16px"><h3>Request added for the studio</h3>${mail ? `<p class="small">Now send the email copy to ${esc(to)}:</p><a class="btn primary" href="${esc(mail)}" target="_blank" rel="noopener">Email ${esc(to)}</a>` : ""}</div>`;
          toast("Request sent to the studio");
        };
      }
    );
  }

  const counted = s => s.onHand !== "" && s.onHand != null;

  /* Catalogue thumbnails: read from the catalogue's own CSVs so updates there show here */
  const THUMB = {};
  let thumbsLoading = null;
  function parseCSV(t) {
    const rows = [];
    let row = [],
      f = "",
      q = false;
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (q) {
        if (c === '"') {
          if (t[i + 1] === '"') {
            f += '"';
            i++;
          } else q = false;
        } else f += c;
      } else if (c === '"') q = true;
      else if (c === ",") {
        row.push(f);
        f = "";
      } else if (c === "\n" || c === "\r") {
        if (c === "\r" && t[i + 1] === "\n") i++;
        row.push(f);
        rows.push(row);
        row = [];
        f = "";
      } else f += c;
    }
    if (f || row.length) {
      row.push(f);
      rows.push(row);
    }
    return rows;
  }
  const MAT = {};
  let matsReady = false;
  const MAT_FILES = ["banners", "brochures", "clinical", "posters", "pricelists", "offers", "misc", "digital", "pastevents"];
  const MAT_CAT = {
    brochures: "Brochures & flyers",
    clinical: "Clinical handouts & guides",
    posters: "Posters",
    pricelists: "Price lists",
    offers: "Special offer forms",
    misc: "Stands, merchandise & extras",
    digital: "Digital assets",
    pastevents: "Made for events",
  };
  const MAT_ORDER = [
    "Roll-up banners",
    "Backlit & large banners",
    "Brochures & flyers",
    "Clinical handouts & guides",
    "Posters",
    "Price lists",
    "Special offer forms",
    "Stands, merchandise & extras",
    "Digital assets",
    "Made for events",
  ];
  function loadThumbs() {
    if (thumbsLoading) return thumbsLoading;
    thumbsLoading = Promise.all(
      MAT_FILES.map(n =>
        fetch("cat/data/" + n + ".csv")
          .then(r => (r.ok ? r.text() : ""))
          .then(t => {
            const [hd, ...rs] = parseCSV(t);
            if (!hd) return;
            const H = hd.map(x => x.trim());
            rs.forEach(r => {
              const o = {};
              H.forEach((k, i) => (o[k] = (r[i] || "").trim()));
              const code = o.banner_id || o.item_id;
              if (!code) return;
              const pic = u => (!u ? "" : /^data:/.test(u) ? u : "cat/" + u);
              const cat =
                n === "banners" ? (/roll|table/i.test(o.banner_type) ? "Roll-up banners" : "Backlit & large banners") : MAT_CAT[n];
              MAT[code] = {
                code,
                file: n,
                cat,
                name: o.name,
                section: o.section || o.banner_type,
                brand: o.brand,
                language: o.language,
                format: o.format || o.banner_type,
                version: o.version || o.artwork_date,
                status: o.status,
                notes: o.notes,
                region: o.region,
                currency: o.currency,
                thumb: pic(o.thumbnail),
                thumb2: pic(o.thumbnail_2),
                eventId: o.event_id,
                owned: o.qty_owned,
                sourceFile: o.source_file,
                printFile: o.print_file,
                edition: o.edition,
                storedAt: o.stored_at,
                action: o.action_needed,
                bannerRef: o.banner_ref,
              };
              if (o.thumbnail) THUMB[code] = pic(o.thumbnail);
            });
          })
          .catch(() => {})
      )
    ).then(() => {
      matsReady = true;
      render();
    });
    return thumbsLoading;
  }
  const thumbFor = s =>
    THUMB[s.code] || THUMB[codesIn(s.materials)[0]] || (s.stockId && THUMB[(D.stock.find(x => x.id === s.stockId) || {}).code]) || "";
  const thumbImg = (s, cls = "th") => {
    const u = thumbFor(s);
    return u
      ? `<img class="${cls}" src="${esc(u)}" alt="" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'${cls} none',title:'No picture yet'})); ">`
      : `<span class="${cls} none" title="No picture yet"></span>`;
  };

  const stockTabs = on =>
    `<div class="seg" role="tablist" style="margin:0 0 18px"><a class="btn ${on !== "audit" ? "primary" : "ghost"}" href="#materials">Catalogue and stock levels</a><a class="btn ${on === "audit" ? "primary" : "ghost"}" href="#audit" data-audit="">Stock take</a></div>`;
  /* Stock items that aren't in the catalogue still show as cards, so there's one list for everything */
  const stockOnlyMats = () =>
    D.stock
      .filter(s => !s.code || !MAT[s.code])
      .map(s => ({
        code: s.code || "",
        stockId: s.id,
        stockOnly: true,
        name: s.item,
        cat: s.category || "Other stock",
        section: s.format || "",
        language: s.language || "",
        brand: s.brand || "",
        thumb: thumbFor(s),
      }));
  const matStock = m => (m.stockId ? D.stock.find(x => x.id === m.stockId) : stockFor(m.code));
  const stockMatch = m => {
    const f = state.matStock;
    if (!f) return true;
    const s = matStock(m);
    if (!s) return false;
    return f === "low" ? ["reorder", "warn"].includes(stockLevel(s)) : f === "todo" ? !counted(s) : f === "in" ? true : true;
  };

  V.activity = () => {
    const who = [...new Set(D.activity.map(a => a.by))];
    const list = D.activity.filter(
      a => (!state.feedWho || a.by === state.feedWho) && (!state.q || (a.label + " " + (a.text || "")).toLowerCase().includes(state.q))
    );
    const byDay = {};
    for (const a of list) {
      const d = (a.at || "").slice(0, 10);
      (byDay[d] ||= []).push(a);
    }
    return (
      title("Who changed", "what, and when", "Every add, edit, delete and note across the hub, signed with the person's name.") +
      `<div class="spread"><select id="feed-who" style="width:auto" aria-label="Person"><option value="">Everyone</option>${who.map(id => `<option value="${esc(id)}"${state.feedWho === id ? " selected" : ""}>${esc(S.name(id))}</option>`).join("")}</select></div>` +
      (Object.keys(byDay).length
        ? Object.entries(byDay)
            .map(
              ([d, items]) =>
                `<section class="sec"><h2>${esc(new Date(d + "T12:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }))}</h2><div class="feed">${items.map(evHtml).join("")}</div></section>`
            )
            .join("")
        : `<div class="empty">No changes recorded yet.</div>`)
    );
  };

  const ICON = {
    pen: `<svg viewBox="0 0 24 24"><path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/></svg>`,
    book: `<svg viewBox="0 0 24 24"><path d="M4 5h7v15H4zM13 5h7v15h-7z"/></svg>`,
    swatch: `<svg viewBox="0 0 24 24"><circle cx="8" cy="8" r="4"/><circle cx="16" cy="16" r="4"/><path d="M16 4h4v4M4 16v4h4"/></svg>`,
    box: `<svg viewBox="0 0 24 24"><path d="M3 7l9-4 9 4-9 4zM3 7v10l9 4 9-4V7M12 11v10"/></svg>`,
    doc: `<svg viewBox="0 0 24 24"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/></svg>`,
    send: `<svg viewBox="0 0 24 24"><path d="M3 11l18-8-8 18-2-8z"/></svg>`,
  };
  const tool = (href, icon, h, p) => {
    const u = safeUrl(href);
    const inHub = u === C.links.catalogue ? "#materials" : u === C.links.signature ? "#signature" : "";
    return u
      ? `<a class="tool" href="${esc(inHub || u)}"${inHub ? "" : ' target="_blank" rel="noopener"'}><span class="shape">${ICON[icon]}</span><h3>${esc(h)}</h3><p>${esc(p)}</p><span class="go">Open →</span></a>`
      : "";
  };

  V.tools = () =>
    title(
      "Links",
      "",
      "Shortcuts to things that live outside the hub. Add the team's Drive folders, forms and logins here so everyone finds them in one place."
    ) +
    `<div class="grid g3">
    ${safeUrl(C.links.catalogue) ? `<a class="tool" href="${esc(C.links.catalogue)}"><span class="shape">${ICON.doc}</span><h3>Original Event Materials catalogue</h3><p>The catalogue as it was before the hub, with its own reports. Kept so nothing is lost.</p><span class="go">Open ↗</span></a>` : ""}
    ${(D.links || [])
      .slice()
      .sort((a, b) => (a.title || "").localeCompare(b.title || ""))
      .map(
        l =>
          `<div class="tool"><a href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener" style="color:inherit;text-decoration:none"><span class="shape">${ICON.doc}</span><h3>${esc(l.title)}</h3><p>${esc(l.note || l.url)}</p><span class="go">Open ↗</span></a>${isHubAdmin() ? `<div style="margin-top:8px">${delBtn("links", l.id, "")}</div>` : ""}</div>`
      )
      .join("")}
  </div>
  ${canW() && ["team", "admin"].includes(role()) ? `<form class="kitform" data-linkadd style="margin-top:18px"><input name="title" placeholder="Name, e.g. Nordic Design drive" required><input name="url" type="url" placeholder="https://…" required><input name="note" placeholder="What it's for (optional)"><button class="btn">Add link</button></form>` : ""}
  ${
    isHubAdmin()
      ? `<h2 style="margin-top:36px">Looking after the hub <small>only you can see this</small></h2>
  <div class="grid g2"><div class="card tint"><h3>Save a copy</h3><p class="small muted">Copies everything in the hub (jobs, requests, print orders, stock and who changed what) so you can paste it into a document and keep it safe. Worth doing before a big tidy-up or a move.</p><button class="btn" id="backup">Copy everything</button></div>
  <div class="card tint"><h3>Bring in a spreadsheet</h3><p class="small muted">Adds lots of rows at once instead of typing them in. Copy the rows from your spreadsheet, including the header row, paste them in and tell the hub which column is which.</p><div class="row"><button class="btn" data-import="print">Print orders</button><button class="btn" data-import="stock">Stock counts</button></div></div>
  ${S.mode === "api" ? `<div class="card tint"><h3>Bring in a backup</h3><p class="small muted">Paste a copy made with "Copy everything" in the claude.ai hub. Jobs, requests, events, print, stock and the rest are added here. Links to PDFs stored inside claude.ai are left out, as they don't work outside it.</p><textarea id="restore-text" rows="4" style="width:100%" placeholder="Paste the backup here"></textarea><div class="row" style="margin-top:8px"><button class="btn primary" id="restore">Bring it in</button></div></div>` : ""}</div>`
      : ""
  }`;

  /* ── Events and materials, linked to jobs, social posts, print and stock ── */
  const codesIn = s =>
    String(s || "")
      .toUpperCase()
      .match(/\b[A-Z]{2}-\d{3}\b/g) || [];
  const evById = id => D.events.find(e => e.id === id);
  const stockFor = c => D.stock.find(s => s.code === c);
  const matName = c => (MAT[c] || {}).name || (stockFor(c) || {}).item || c;
  const CLOSED = () => C.closedEventStatuses || ["Completed", "Cancelled"];
  const isUpcoming = e => !CLOSED().includes(e.status) || (e.end || e.start || "") >= today();
  const evDates = e => {
    if (!e.start) return "Date to confirm";
    const s = fmtDateY(e.start);
    return e.end && e.end !== e.start ? `${fmtDate(e.start)} – ${fmtDateY(e.end)}` : s;
  };
  const evPlace = e => [e.venue, e.city, e.country].filter(Boolean).join(", ");
  const evChip = id => {
    const e = evById(id);
    return e
      ? `<button class="echip" data-event="${esc(id)}" title="${esc(e.name)}"><i></i>${esc(e.name.length > 30 ? e.name.slice(0, 28) + "…" : e.name)}</button>`
      : "";
  };
  const matChip = c =>
    `<button class="mchip" data-mat="${esc(c)}" title="${esc(matName(c))}">${THUMB[c] ? `<img src="${esc(THUMB[c])}" alt="">` : ""}<span>${esc(c)}</span></button>`;
  const links = r => (r.eventId ? evChip(r.eventId) : "") + codesIn(r.materials).slice(0, 3).map(matChip).join("");
  const linkedTo = code => r => codesIn(r.materials).includes(code);
  const evWork = e => ({
    jobs: D.tasks.filter(t => t.eventId === e.id),
    posts: D.social.filter(p => p.eventId === e.id),
    prints: D.print.filter(p => p.eventId === e.id),
    reqs: D.requests.filter(r => r.eventId === e.id),
  });
  const kref = k => codesIn(k.ref)[0] || "";
  const shortOf = k => {
    const s = kref(k) && stockFor(kref(k));
    const q = parseInt(k.qty, 10);
    return s && s.onHand !== "" && s.onHand != null && q > 0 && Number(s.onHand) < q;
  };

  function eventCard(e) {
    const d = e.start ? new Date(e.start + "T12:00") : null,
      w = evWork(e);
    const openJobsN = w.jobs.filter(t => t.status !== "Done").length,
      kit = e.kit || [],
      short = kit.filter(shortOf).length;
    const shipSoon = e.shipBy && e.shipBy >= today() && e.shipBy <= inDays(7);
    return `<button class="ev-card" data-event="${esc(e.id)}"><span class="ev-date">${d ? `<b>${d.getDate()}</b>${esc(d.toLocaleDateString("en-GB", { month: "short" }))}<small>${d.getFullYear()}</small>` : "<b>?</b>TBC"}</span>
    <span class="ev-body"><b>${esc(e.name)}</b><span class="muted small">${esc([evPlace(e), e.type].filter(Boolean).join(" · "))}</span>
    <span class="row">${e.status ? `<span class="chip ${e.status === "Planning" ? "blue" : CLOSED().includes(e.status) ? "mute" : "good"}">${esc(e.status)}</span>` : ""}<span class="chip mute">${pl(kit.length, "kit item")}</span>${openJobsN ? `<span class="chip">${pl(openJobsN, "design job")}</span>` : ""}${w.posts.length ? `<span class="chip">${pl(w.posts.length, "post")}</span>` : ""}${short ? `<span class="chip hot">${short} short</span>` : ""}${e.shipBy ? `<span class="chip ${shipSoon ? "hot" : "mute"}">ship by ${esc(fmtDate(e.shipBy))}</span>` : ""}</span></span></button>`;
  }

  V.events = () => {
    const ev = state.eventId && evById(state.eventId);
    if (ev) return eventPage(ev);
    const all = D.events.filter(e => match(e, "name", "city", "country", "type", "venue"));
    const up = all.filter(isUpcoming).sort((a, b) => (a.start || "9").localeCompare(b.start || "9"));
    const past = all.filter(e => !isUpcoming(e)).sort((a, b) => (b.start || "").localeCompare(a.start || ""));
    const years = [...new Set(past.map(e => (e.start || "").slice(0, 4) || "Undated"))];
    return `<div class="spread" style="align-items:flex-end">${title("Events", "", "Each event's kit, design jobs, social posts and print in one place. Practitioner Support see what's planned; the warehouse packs from the same kit list.")}
      <div class="row"><button class="btn${canW() && ["team", "admin"].includes(role()) ? "" : " primary"}" data-evreq="">Request event materials</button>${canW() && ["team", "admin"].includes(role()) ? `<button class="btn primary" data-new="events">New event</button>` : ""}</div></div>
    <h2>Coming up</h2>${up.length ? `<div class="ev-list">${up.map(eventCard).join("")}</div>` : `<div class="empty">Nothing planned yet.${canW() ? " Add the next event to start its kit list." : ""}</div>`}
    ${years
      .map(y => {
        const list = past.filter(e => ((e.start || "").slice(0, 4) || "Undated") === y);
        return `<section class="sec"><h2>${esc(y)} <small>${pl(list.length, "event")}</small></h2><div class="list">${list.map(e => `<div class="item" data-event="${esc(e.id)}"><span class="who">${esc(initials(e.type || "EV"))}</span><div><div class="t">${esc(e.name)}</div><div class="s">${esc([evDates(e), evPlace(e), e.type].filter(Boolean).join(" · "))}</div></div><div class="row">${(e.kit || []).length ? `<span class="chip mute">${pl(e.kit.length, "kit item")}</span>` : ""}${Object.values(MAT).some(m => m.eventId === e.id) ? `<span class="chip blue">materials made</span>` : ""}</div></div>`).join("")}</div></section>`;
      })
      .join("")}`;
  };

  function eventPage(e) {
    const w = evWork(e),
      kit = e.kit || [],
      made = Object.values(MAT).filter(m => m.eventId === e.id);
    const groups = [...new Set(kit.map(k => k.group || "Kit"))];
    const can = canW() && ["team", "admin"].includes(role());
    const short = kit.filter(shortOf);
    const sec = (h, col, list, fn, empty, label) =>
      `<section class="sec"><div class="spread"><h2>${esc(h)} <small>${list.length}</small></h2>${can ? `<button class="btn" data-evnew="${col}|${esc(e.id)}">${esc(label)}</button>` : ""}</div>${listOr(list, fn, empty)}</section>`;
    const printRow = p =>
      `<div class="item" data-open="print:${esc(p.id)}"><span class="who">${esc(initials(p.printer || "P"))}</span><div><div class="t">${esc(p.item)}</div><div class="s">${esc([p.qty && Number(p.qty).toLocaleString("en-GB") + " copies", p.printer, p.ordered && "ordered " + fmtDateY(p.ordered)].filter(Boolean).join(" · "))}</div></div><span class="chip">${esc(p.status)}</span></div>`;
    return `<button class="btn ghost back" data-event="">← All events</button>
    <div class="spread" style="align-items:flex-end">${title(e.name, "", esc([evDates(e), evPlace(e), e.type].filter(Boolean).join(" · ")))}
      <div class="row">${e.status ? `<span class="chip ${CLOSED().includes(e.status) ? "mute" : "blue"}">${esc(e.status)}</span>` : ""}<button class="btn" data-evreq="${esc(e.id)}">Request materials</button>${can ? `<button class="btn" data-open="events:${esc(e.id)}">Edit details</button>` : ""}</div></div>
    <div class="stats">${statLink(kit.length, "Kit items", short.length ? short.length + " short on stock" : "on the list", "events", short.length ? "hot" : "")}${statLink(w.jobs.filter(t => t.status !== "Done").length, "Design jobs", "open", "events", "t60")}${statLink(w.posts.length, "Social posts", "planned", "events", "t25")}${e.shipBy ? `<span class="stat"><span class="drop ${e.shipBy <= inDays(7) && e.shipBy >= today() ? "hot" : "t25"}">${esc(new Date(e.shipBy + "T12:00").getDate())}</span><span><b>Ship by</b>${esc(fmtDateY(e.shipBy))}</span></span>` : ""}</div>
    ${e.notes ? `<p class="muted" style="max-width:70ch">${esc(e.notes)}</p>` : ""}
    <div class="grid g2">
      <section><h2>Kit list <small>${pl(kit.length, "item")}</small></h2>
        ${
          groups
            .map(
              g =>
                `<h3 class="subsec">${esc(g)}</h3><div class="kit">${kit
                  .map((k, i) => [k, i])
                  .filter(([k]) => (k.group || "Kit") === g)
                  .map(([k, i]) => {
                    const c = kref(k),
                      s = c && stockFor(c);
                    return `<div class="kit-row${shortOf(k) ? " short" : ""}">${c && THUMB[c] ? `<img class="th" src="${esc(THUMB[c])}" alt="" loading="lazy">` : `<span class="th none"></span>`}
            <span class="kit-name">${c ? `<button class="linkish" data-mat="${esc(c)}">${esc(k.item || matName(c))}</button>` : esc(k.item)}<small>${esc([k.ref, k.day, k.timing].filter(Boolean).join(" · "))}</small>${c && regionClash(e, c) ? `<small class="clash">⚠ ${esc(regionClash(e, c))}: check the QR codes and links</small>` : ""}</span>
            <span class="kit-q">${esc(k.qty || "")}</span><span class="kit-s">${s && s.onHand !== "" && s.onHand != null ? `${esc(s.onHand)} in stock` : ""}</span>
            ${can ? `<button class="x" data-kitdel="${esc(e.id)}|${i}" aria-label="Remove ${esc(k.item)}">×</button>` : ""}</div>`;
                  })
                  .join("")}</div>`
            )
            .join("") || `<div class="empty">No kit yet. Add materials below, or from any item under Materials.</div>`
        }
        ${
          can
            ? `<form class="kitform" data-kitadd="${esc(e.id)}"><input name="m" list="mat-list" placeholder="Add a material: code or name" aria-label="Material"><input name="q" type="number" min="1" placeholder="Qty" aria-label="Quantity" style="max-width:80px"><input name="g" list="kit-groups" placeholder="Group" aria-label="Group" style="max-width:150px"><button class="btn">Add</button></form>
          <datalist id="mat-list">${Object.values(MAT)
            .filter(m => m.file !== "pastevents" && m.file !== "digital")
            .map(m => `<option value="${esc(m.code + " — " + m.name)}">`)
            .join(
              ""
            )}</datalist><datalist id="kit-groups">${[...new Set(D.events.flatMap(x => (x.kit || []).map(k => k.group)).filter(Boolean))].map(g => `<option value="${esc(g)}">`).join("")}</datalist>`
            : ""
        }
      </section>
      <section>
        ${sec("Design jobs", "tasks", w.jobs, t => jobItem(t), "No design jobs linked yet.", "New design job")}
        ${sec("Social posts", "social", w.posts, p => postItem(p), "No posts planned for this event.", "Plan a post")}
        ${sec("Print", "print", w.prints, printRow, "Nothing ordered for this event yet.", "Add a print job")}
        ${w.reqs.length ? `<section class="sec"><h2>Requests <small>${w.reqs.length}</small></h2><div class="list">${w.reqs.map(r => `<div class="item" data-open="requests:${esc(r.id)}"><span class="who">${esc(initials(r.requester || "R"))}</span><div><div class="t">${esc(r.title)}</div><div class="s">${esc([r.requester, r.status].filter(Boolean).join(" · "))}</div></div></div>`).join("")}</div></section>` : ""}
      </section>
    </div>
    ${made.length ? `<section class="sec"><h2>Made for this event <small>${made.length}</small></h2><div class="mat-grid">${matGroups(made).map(matCard).join("")}</div></section>` : ""}`;
  }

  // One card per design: banner copies with the same name, brand and language are shown together, with where each copy is.
  function matGroups(list) {
    const out = [],
      byKey = {};
    list.forEach(m => {
      if (m.file !== "banners") {
        out.push([m]);
        return;
      }
      const k = [m.name, m.brand, m.language, m.cat].join("|");
      if (!byKey[k]) {
        byKey[k] = [];
        out.push(byKey[k]);
      }
      byKey[k].push(m);
    });
    return out;
  }
  const shortEvName = e =>
    e.name
      .replace(/^The Nordic Conference /, "")
      .replace(/^dnalife Certification Course /, "")
      .replace(/^Lifestyle Medicine Summit Asia \(LMSA\) /, "LMSA ");
  function matCard(g) {
    if (!Array.isArray(g)) g = [g];
    const m = g[0],
      codes = g.map(x => x.code);
    const where = {};
    g.forEach(x => {
      const s = stockFor(x.code);
      const loc = (s && s.location) || x.storedAt || "";
      const n = s && s.onHand !== "" && s.onHand != null ? Number(s.onHand) : Number(x.owned) || (m.file === "banners" ? 1 : 0);
      if (loc) where[loc] = (where[loc] || 0) + n;
    });
    const used = D.events
      .filter(
        e =>
          (e.kit || []).some(k => codesIn(k.ref).some(c => codes.includes(c))) ||
          codesIn(e.featured).some(c => codes.includes(c)) ||
          (codes.includes(m.code) && m.eventId === e.id)
      )
      .sort((a, b) => (b.start || "").localeCompare(a.start || ""));
    const s = g.length === 1 ? matStock(m) : null;
    const tagList = [
      m.language,
      m.brand,
      shortRegion(matRegion(m)),
      isNonIvdr(m.code) ? "Non-IVDR" : forEurope(m) ? "For Europe" : "",
    ].filter(Boolean);
    const retired = filesFor(m.code).retired;
    const lvl = s && stockLevel(s);
    return `<button class="mat${retired ? " retired" : ""}${lvl === "reorder" ? " low" : lvl === "warn" ? " warn" : ""}" ${m.stockOnly ? `data-open="stock:${esc(m.stockId)}"` : `data-mat="${esc(m.code)}"`}>${thumbImg(m, "mat-img")}<span class="mat-body"><span class="mat-sec">${esc(m.section || m.cat || "")}${retired ? ` · <span class="ret">Retired</span>` : ""}</span><b>${esc(m.name)}</b>
    ${tagList.length ? `<span class="tags">${tagList.map(t => `<i${t === "Non-IVDR" ? ' class="warn"' : ""}>${esc(t)}</i>`).join("")}</span>` : ""}
    ${
      used.length
        ? `<span class="tags">${used
            .slice(0, 3)
            .map(e => `<i class="ev">📍 ${esc(shortEvName(e))}</i>`)
            .join("")}${used.length > 3 ? `<i>+${used.length - 3}</i>` : ""}</span>`
        : ""
    }
    ${
      Object.keys(where).length
        ? `<span class="tags">${Object.entries(where)
            .map(([l, n]) => `<i class="loc">${esc(l)}${n ? ` <b>${n}</b>` : ""}</i>`)
            .join("")}</span>`
        : ""
    }
    ${s ? `<span class="tags">${counted(s) ? `<i class="stockn">In stock <b>${esc(s.onHand)}</b></i>${levelChip(s)}` : `<i>Not counted yet</i>`}</span>` : ""}</span>
    <span class="mat-code">${esc(codes.length > 1 ? codes.length + " copies · " + codes[0] + "…" : m.code)}</span></button>`;
  }

  V.materials = () => {
    const stockView = isTeam() || role() === "warehouse";
    if (stockView) loadThumbs();
    const all = Object.values(MAT)
      .filter(m => (state.showHidden || !filesFor(m.code).hidden) && (state.showRetired || !filesFor(m.code).retired))
      .concat(stockView ? stockOnlyMats() : []);
    const done = D.stock.filter(counted).length;
    const stockBar = stockView
      ? `<div class="stats" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr))">
      <button class="stat" data-mstock=""><span class="drop">${D.stock.length}</span><span><b>In the stock list</b>printed items we keep</span></button>
      <button class="stat" data-mstock="todo"><span class="drop t25">${D.stock.length - done}</span><span><b>To count</b>no number yet</span></button>
      <button class="stat" data-mstock="low"><span class="drop ${lowStock().length ? "hot" : warnStock().length ? "t60" : "t25"}">${lowStock().length + warnStock().length}</span><span><b>Low or reorder</b>${esc(C.stockWarnAt || 200)} or fewer</span></button></div>
    <div class="row" style="margin:6px 0 4px"><select id="mat-stock" aria-label="Stock" style="width:auto"><option value="">Stock: show everything</option>${[
      ["in", "Only items we keep in stock"],
      ["low", "Low or reorder"],
      ["todo", "Not counted yet"],
    ]
      .map(([k, l]) => `<option value="${k}"${state.matStock === k ? " selected" : ""}>${l}</option>`)
      .join(
        ""
      )}</select>${canW() && isTeam() ? `<button class="btn" data-import="stock">Paste stock from spreadsheet</button><button class="btn" data-new="stock">Add stock item</button>` : ""}<a class="btn primary" href="#audit">Do a stock take</a></div>`
      : "";
    const head = `<div class="spread">${title("Materials", "catalogue", stockView ? "Every banner, brochure, poster and handout in one place, with how many we have and where they're kept. Click a picture for details, print history and the events it was used at." : "Every banner, brochure, poster and handout. Click a picture for details and downloads.")}<div class="row">${(D.matfiles || []).some(f => f.retired) ? `<label class="small"><input type="checkbox" id="show-retired"${state.showRetired ? " checked" : ""}> Show retired</label>` : ""}${isHubAdmin() && (D.matfiles || []).some(f => f.hidden) ? `<label class="small"><input type="checkbox" id="show-hidden"${state.showHidden ? " checked" : ""}> Show removed</label>` : ""}${["team", "admin"].includes(role()) ? `<button class="btn" data-naming-guide>How to name files and new codes</button>` : ""}</div></div>`;
    if (!matsReady) return head + `<p class="muted">Loading the catalogue…</p>`;
    const head2 = head + stockBar;
    const cat = state.matCat || "",
      cats = MAT_ORDER.filter(c => all.some(m => m.cat === c)).concat(
        [...new Set(all.map(m => m.cat))].filter(c => c && !MAT_ORDER.includes(c))
      );
    const list = matFilter(all, cat).filter(stockMatch);
    const bar = matFilterBar(
      all,
      all.filter(m => !cat || m.cat === cat),
      cats,
      cat,
      false
    );
    const designs = matGroups(list).length;
    if (!list.length) return head2 + bar + `<div class="empty">Nothing matches. Try clearing a filter.</div>`;
    const groups = matGroupsBy(list, cat, cats);
    return (
      head2 +
      bar +
      `<p class="muted small" style="margin:6px 0 0">${pl(designs, "design")}${designs !== list.length ? ` · ${list.length} items` : ""}</p>` +
      groups
        .map(([k, items]) => {
          const cards = matGroups(items);
          const shown = !cat && !state.matGroup && !state.q ? cards.slice(0, 12) : cards;
          return `<section class="sec"><div class="spread">${k ? `<h2>${esc(k)} <small>${cards.length}</small></h2>` : "<span></span>"}${shown.length < cards.length ? `<button class="btn ghost" data-mcat="${esc(k)}">See all ${cards.length} →</button>` : ""}</div><div class="mat-grid">${shown.map(matCard).join("")}</div></section>`;
        })
        .join("")
    );
  };

  V.stock = () => V.materials();

  /* ── Regions: _NL_ files are the Nordic Labs region (UK, DK, SE, PT, DE, FI); _DL_ files the dnalife region (everywhere else); Canada is dual ── */
  const MAT_REGIONS = ["Nordic Labs region", "dnalife region", "Dual branded"];
  const REGION_NOTE = {
    "Nordic Labs region": "UK, Denmark, Sweden, Portugal, Germany, Finland",
    "dnalife region": "all other countries",
    "Dual branded": "Canada",
  };
  /* Which region an event is in: Nordic Labs (UK, DK, SE, PT, DE, FI), dual (Canada), otherwise dnalife */
  const NL_COUNTRIES = ["uk", "united kingdom", "england", "scotland", "wales", "denmark", "sweden", "portugal", "germany", "finland"];
  const eventRegion = e => {
    const c = String((e && e.country) || "")
      .trim()
      .toLowerCase();
    if (!c) return "";
    return NL_COUNTRIES.includes(c) ? "Nordic Labs region" : c === "canada" ? "dual" : "dnalife region";
  };
  /* IVDR: a file marked "for Europe" is the EU version; the same item without it is non-IVDR. Can be set by hand too. */
  const forEurope = m =>
    /for\s*europe/i.test(
      [m.sourceFile, m.printFile, m.file, m.name, m.notes, filesFor(m.code).webName, filesFor(m.code).printName].join(" ")
    );
  const isNonIvdr = code => {
    const f = filesFor(code);
    if (f.nonIvdr != null) return !!f.nonIvdr;
    const m = MAT[code];
    if (!m || forEurope(m)) return false;
    return Object.values(MAT).some(x => x.code !== code && x.name === m.name && forEurope(x));
  };
  const EU_COUNTRIES = [
    "austria",
    "belgium",
    "bulgaria",
    "croatia",
    "cyprus",
    "czech republic",
    "czechia",
    "denmark",
    "estonia",
    "finland",
    "france",
    "germany",
    "greece",
    "hungary",
    "ireland",
    "italy",
    "latvia",
    "lithuania",
    "luxembourg",
    "malta",
    "netherlands",
    "poland",
    "portugal",
    "romania",
    "slovakia",
    "slovenia",
    "spain",
    "sweden",
  ];
  const ivdrClash = (e, code) =>
    isNonIvdr(code) &&
    EU_COUNTRIES.includes(
      String((e && e.country) || "")
        .trim()
        .toLowerCase()
    )
      ? "Non-IVDR material at an EU event"
      : "";
  const regionClash0 = (e, code) => {
    const er = eventRegion(e),
      m = MAT[code];
    if (!er || er === "dual" || !m) return "";
    const mr = matRegion(m);
    return (mr === "Nordic Labs region" || mr === "dnalife region") && mr !== er
      ? `${mr === "Nordic Labs region" ? "NL" : "DL"} edition at a ${er === "Nordic Labs region" ? "Nordic Labs" : "dnalife"}-region event`
      : "";
  };
  const regionClash = (e, code) => [ivdrClash(e, code), regionClash0(e, code)].filter(Boolean).join("; ");
  function matRegion(m) {
    const f = [m.sourceFile, m.printFile, m.edition, m.name].join(" ");
    if (/(^|[_\s(])NL([_\s)]|$)|nordic labs region/i.test(f) && !/_DL_/.test(f)) return "Nordic Labs region";
    if (/(^|[_\s(])DL([_\s)]|$)|dnalife region/i.test(f)) return "dnalife region";
    const br = String(m.brand || "");
    if (/&|dual/i.test(br)) return "Dual branded";
    if (/^nordic/i.test(br)) return "Nordic Labs region";
    if (/dnalife/i.test(br)) return "dnalife region";
    return "";
  }
  const regionMatch = (m, v) => {
    const r = matRegion(m);
    return v === "Dual branded" ? r === v : !r || r === v || r === "Dual branded";
  };
  const shortRegion = r =>
    r === "Nordic Labs region" ? "NL region" : r === "dnalife region" ? "DL region" : r === "Dual branded" ? "Dual" : "";

  /* ── Downloads: web and print-ready (INP) PDFs for each material ── */
  // PDFs uploaded from the Nordic Design drive are matched to materials by file size (data/pdfmap.json).
  let pdfSynced = false;
  async function syncPdfs() {
    if (pdfSynced || S.mode === "api" || !window.claude) return;
    pdfSynced = true;
    try {
      const assets = await window.claude.use("assets");
      if (!assets) return;
      const [map, list] = await Promise.all([fetch("data/pdfmap.json").then(r => (r.ok ? r.json() : {})), assets.list()]);
      const byCode = {};
      const dup = new Set(map.dup || []),
        ids = map.ids || {},
        auto = new Set();
      for (const a of list.assets || []) {
        const hits = ids[a.id] || (dup.has(String(a.sizeBytes)) ? [] : map[String(a.sizeBytes)] || []);
        if (hits.length || dup.has(String(a.sizeBytes))) auto.add(a.url || "/_blob/" + a.id);
        for (const [code, kind, name] of hits) (byCode[code] = byCode[code] || {})[kind] = { url: a.url || "/_blob/" + a.id, name };
      }
      let n = 0;
      for (const [code, f] of Object.entries(byCode)) {
        const cur = filesFor(code),
          doc = { id: code };
        for (const k of ["web", "print", "exp"]) {
          if (f[k] && (!cur[k] || (auto.has(cur[k]) && cur[k] !== f[k].url))) {
            doc[k] = f[k].url;
            doc[k + "Name"] = f[k].name;
          } else if (!f[k] && cur[k] && auto.has(cur[k])) {
            doc[k] = "";
            doc[k + "Name"] = "";
          }
        }
        if (Object.keys(doc).length > 1) {
          await S.quiet("matfiles", doc);
          n++;
        }
      }
      if (n) toast(`Linked PDFs for ${n} materials`);
    } catch (e) {
      console.warn("PDF sync", e);
    }
  }
  const NO_FILES = ["Roll-up banners", "Backlit & large banners", "Digital assets", "Made for events", "Stands, merchandise & extras"];
  const PRAC_CATS = ["Brochures & flyers", "Clinical handouts & guides"];
  const filesFor = code => (D.matfiles || []).find(f => f.id === code) || {};
  function downloadButtons(m, practitioner) {
    const f = filesFor(m.code),
      web = safeUrl(f.web),
      inp = safeUrl(f.print),
      exp = safeUrl(f.exp);
    const team = !practitioner && ["team", "admin"].includes(role());
    // Design and Marketing get a download for every material that has a file; others never for banners, digital or made-for-events
    if (NO_FILES.includes(m.cat) && !(team && (web || inp || exp))) return "";
    if (!team && m.cat === "Special offer forms") return "";
    // Outside Design and Marketing, nobody prints brochures (or banners, offers, digital, made-for-events, stands and merch, which have no downloads at all)
    const flyerLike = /flyer|leaflet|insert|handout|cheat sheet|guide|chart|poster/i.test([m.name, m.format, m.section].join(" "));
    const isBrochure =
      !flyerLike &&
      (/brochure|booklet/i.test([m.name, m.format, m.section].join(" ")) ||
        (m.cat === "Brochures & flyers" && /brochure/i.test(m.section || "")));
    const onlineOnly = !team && isBrochure;
    const inpShown = onlineOnly ? "" : inp;
    // One file that isn't marked as a web version (e.g. "DUTCH Prac Handout_EN_01.pdf") is the print file too
    const single = web && !inp && !/(^|[_\s-])(web|online)([_\s.-]|$)/i.test(f.webName || "") && !onlineOnly;
    const same = single || (web && inpShown && (web === inpShown || (f.webName && f.webName === f.printName)));
    const btns = same
      ? `<a class="btn primary" href="${esc(web)}" target="_blank" rel="noopener" data-art>Download</a>${team && exp && isDesign() ? `<a class="btn" href="${esc(exp)}" target="_blank" rel="noopener" data-art>Download external print version (EXP)</a>` : ""}`
      : `${web ? `<a class="btn primary" href="${esc(web)}" target="_blank" rel="noopener" data-art>Download web version</a>` : ""}${inpShown ? `<a class="btn" href="${esc(inpShown)}" target="_blank" rel="noopener" data-art>${team ? "Download print version (INP)" : "Download print version"}</a>` : ""}${team && exp && isDesign() ? `<a class="btn" href="${esc(exp)}" target="_blank" rel="noopener" data-art>Download external print version (EXP)</a>` : ""}`;
    const names =
      team && (web || inp || exp)
        ? `<dl class="facts small dl-names">${web ? `<dt>Web file</dt><dd>${esc(f.webName || "—")}</dd>` : ""}${inp ? `<dt>Print file</dt><dd>${esc(f.printName || "—")}</dd>` : ""}${exp && isDesign() ? `<dt>EXP file</dt><dd>${esc(f.expName || "—")}</dd>` : ""}</dl>`
        : "";
    return `<div class="dl">${btns || `<span class="muted small">${practitioner ? "Download coming soon." : "No PDFs added yet."}</span>`}${names}
    ${team && canW() ? `<details class="dl-edit"><summary>${web || inp ? "Replace" : "Add"} the PDFs</summary><form class="form" data-matfiles="${esc(m.code)}"><label class="full">Web version: upload a PDF<input name="webFile" type="file" accept="application/pdf"></label><label class="full">…or paste a link<input name="web" type="url" value="${esc(/^https?:/.test(f.web || "") ? f.web : "")}" placeholder="https://…"></label><label class="full">Print version (INP): upload a PDF<input name="printFile" type="file" accept="application/pdf"></label><label class="full">…or paste a link<input name="print" type="url" value="${esc(/^https?:/.test(f.print || "") ? f.print : "")}" placeholder="https://…"></label><button class="btn">Save</button></form></details>` : ""}</div>`;
  }

  /* ── Filters, as in the catalogue: section tiles, region, brand, language, format, used at, needs action, group by ── */
  function usedAtCodes() {
    const m = {};
    D.events.forEach(e => {
      (e.kit || []).forEach(k => codesIn(k.ref).forEach(c => (m[c] = m[c] || new Set()).add(e.id)));
      codesIn(e.featured).forEach(c => (m[c] = m[c] || new Set()).add(e.id));
    });
    Object.values(MAT).forEach(x => {
      if (x.eventId) (m[x.code] = m[x.code] || new Set()).add(x.eventId);
    });
    return m;
  }
  function matFilterBar(all, pool, cats, cat, practitioner) {
    const sel = (id, label, vals, cur) =>
      vals.length > 1
        ? `<select id="${id}" aria-label="${esc(label)}" style="width:auto"><option value="">${esc(label)}: all</option>${vals.map(v => `<option value="${esc(v)}"${cur === v ? " selected" : ""}>${esc(v)}</option>`).join("")}</select>`
        : "";
    const uniq = k => [...new Set(pool.map(m => m[k]).filter(Boolean))].sort();
    const secs = cat
      ? [
          ...new Set(
            all
              .filter(m => m.cat === cat)
              .map(m => m.section)
              .filter(Boolean)
          ),
        ]
      : [];
    const used = usedAtCodes(),
      evs = practitioner
        ? []
        : D.events
            .filter(e => pool.some(m => (used[m.code] || new Set()).has(e.id)))
            .sort((a, b) => (b.start || "").localeCompare(a.start || ""));
    return `<div class="chips filt">${practitioner ? "" : `<button class="chip${!cat ? " blue" : ""}" data-mcat="">All <small>${all.length}</small></button>`}${cats.map(c => `<button class="chip${cat === c ? " blue" : ""}" data-mcat="${esc(c)}">${esc(c)} <small>${all.filter(m => m.cat === c).length}</small></button>`).join("")}</div>
    ${
      secs.length > 1
        ? `<div class="sec-tiles"><button class="sec-tile${!state.matSec ? " on" : ""}" data-msec=""><span>All types</span><small>${all.filter(m => m.cat === cat).length}</small></button>${secs
            .map(s => {
              const ex = all.find(m => m.cat === cat && m.section === s && m.thumb);
              return `<button class="sec-tile${state.matSec === s ? " on" : ""}" data-msec="${esc(s)}">${ex ? `<img src="${esc(ex.thumb)}" alt="" loading="lazy" onerror="this.remove()">` : ""}<span>${esc(s)}</span><small>${all.filter(m => m.cat === cat && m.section === s).length}</small></button>`;
            })
            .join("")}</div>`
        : ""
    }
    <div class="filters">
      <input type="search" id="mat-q" placeholder="Search materials…" value="${esc(state.q || "")}" aria-label="Search materials">
      <select id="mat-region" aria-label="Region" style="width:auto"><option value="">Region: all</option>${MAT_REGIONS.map(r => `<option value="${esc(r)}"${state.matRegion === r ? " selected" : ""}>${esc(r)} (${esc(REGION_NOTE[r])})</option>`).join("")}</select>
      ${sel("mat-brand", "Brand", uniq("brand"), state.matBrand)}${sel("mat-lang", "Language", uniq("language"), state.matLang)}${sel("mat-format", "Format", uniq("format"), state.matFormat)}
      ${evs.length ? `<select id="mat-used" aria-label="Used at" style="width:auto"><option value="">Used at: any event</option>${evs.map(e => `<option value="${esc(e.id)}"${state.matUsed === e.id ? " selected" : ""}>${esc(e.name)}</option>`).join("")}</select>` : ""}
      ${!practitioner && pool.some(m => m.action) ? `<label class="muted small" style="flex-direction:row;gap:6px;align-items:center"><input type="checkbox" id="mat-action"${state.matAction ? " checked" : ""}> Needs action</label>` : ""}
      <select id="mat-ivdr" aria-label="IVDR" style="width:auto"><option value="">IVDR: all</option><option value="ok"${state.matIvdr === "ok" ? " selected" : ""}>IVDR: fine for Europe</option><option value="non"${state.matIvdr === "non" ? " selected" : ""}>Non-IVDR only (not for EU)</option></select>
      <select id="mat-group" aria-label="Group by" style="width:auto">${[
        ["", cat ? "Group by type" : "Group by category"],
        ["brand", "Group by brand"],
        ["language", "Group by language"],
        ["region", "Group by region"],
        ["none", "No groups"],
      ]
        .map(([v, l]) => `<option value="${v}"${(state.matGroup || "") === v ? " selected" : ""}>${l}</option>`)
        .join("")}</select>
    </div>`;
  }
  function matFilter(list, cat) {
    const used = state.matUsed ? usedAtCodes() : null,
      q = (state.q || "").toLowerCase();
    return list.filter(
      m =>
        (!cat || m.cat === cat) &&
        (!state.matSec || !cat || m.section === state.matSec) &&
        (!state.matRegion || regionMatch(m, state.matRegion)) &&
        (!state.matBrand ||
          m.brand === state.matBrand ||
          String(m.brand || "")
            .split(/\s*&\s*/)
            .includes(state.matBrand)) &&
        (!state.matLang || m.language === state.matLang) &&
        (!state.matFormat || m.format === state.matFormat) &&
        (!used || (used[m.code] || new Set()).has(state.matUsed)) &&
        (!state.matAction || m.action) &&
        (!state.matIvdr || (state.matIvdr === "non") === isNonIvdr(m.code)) &&
        (!q || [m.code, m.name, m.section, m.format, m.notes, m.brand, m.language, matRegion(m)].join(" ").toLowerCase().includes(q))
    );
  }
  function matGroupsBy(list, cat, cats) {
    const g = state.matGroup || "";
    const key = m =>
      g === "brand"
        ? m.brand || "No brand"
        : g === "language"
          ? m.language || "No language"
          : g === "region"
            ? matRegion(m) || "Any region"
            : g === "none"
              ? ""
              : cat
                ? m.section || "Other"
                : m.cat;
    const keys = [...new Set(list.map(key))];
    if (!g && !cat) keys.sort((a, b) => cats.indexOf(a) - cats.indexOf(b));
    return keys.map(k => [k, list.filter(m => key(m) === k)]);
  }

  /* Practitioners: brochures, flyers and clinical guides to download */
  function practitionerMaterials() {
    if (!matsReady) {
      loadThumbs();
      return `<p class="muted">Loading materials…</p>`;
    }
    const all = Object.values(MAT).filter(
      m =>
        PRAC_CATS.includes(m.cat) &&
        !filesFor(m.code).hidden &&
        !filesFor(m.code).retired &&
        !/internal|not to be shared/i.test(m.notes || "")
    );
    const cat = PRAC_CATS.includes(state.matCat) ? state.matCat : "";
    const list = matFilter(all, cat);
    return `<h2 style="margin-top:8px">Brochures, flyers and clinical guides</h2>${matFilterBar(
      all,
      all.filter(m => !cat || m.cat === cat),
      PRAC_CATS,
      cat,
      true
    )}
    ${
      list.length
        ? matGroupsBy(list, cat, PRAC_CATS)
            .map(
              ([k, items]) =>
                `<section class="sec">${k ? `<h2>${esc(k)} <small>${items.length}</small></h2>` : ""}<div class="mat-grid">${items
                  .map(
                    m =>
                      `<button class="mat" data-pmat="${esc(m.code)}">${thumbImg(m, "mat-img")}<span class="mat-body"><span class="mat-sec">${esc(m.section || "")}</span><b>${esc(m.name)}</b><span class="tags">${[
                        m.language,
                        shortRegion(matRegion(m)),
                        m.format,
                      ]
                        .filter(Boolean)
                        .map(t => `<i>${esc(t)}</i>`)
                        .join(
                          ""
                        )}</span></span>${safeUrl(filesFor(m.code).web) ? `<span class="mat-code">PDF to download</span>` : ""}</button>`
                  )
                  .join("")}</div></section>`
            )
            .join("")
        : `<div class="empty">Nothing matches. Try clearing a filter.</div>`
    }`;
  }
  function openPracMaterial(code) {
    const m = MAT[code];
    if (!m) return;
    openDrawer(
      m.name,
      `${matHero(m, false)}
    <dl class="facts">${[
      ["Type", [m.cat, m.section].filter(Boolean).join(" · ")],
      ["Format", m.format],
      ["Brand", m.brand],
      ["Language", m.language],
      ["Region", matRegion(m) && matRegion(m) + " (" + REGION_NOTE[matRegion(m)] + ")"],
      ["Version", m.version],
    ]
      .filter(([, v]) => v)
      .map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`)
      .join("")}</dl>
    <div style="margin-top:16px">${downloadButtons(m, true)}</div>`
    );
  }

  /* Artwork: a picture you upload replaces the catalogue picture everywhere in the hub */
  function applyArt() {
    for (const f of D.matfiles || []) {
      const m = MAT[f.id];
      if (!m) continue;
      if (!("thumbOrig" in m)) m.thumbOrig = m.thumb || "";
      const u = f.art ? safeUrl(f.art) : "";
      m.thumb = u || m.thumbOrig;
      if (m.thumb) THUMB[f.id] = m.thumb;
    }
  }
  function matHero(m, can) {
    const f = filesFor(m.code),
      pics = [m.thumb, m.thumb2].filter(Boolean);
    return `<div class="mat-hero">${pics.map(u => `<button type="button" class="zoomable" data-zoom="${esc(u)}" title="Click to zoom"><img src="${esc(u)}" alt="${esc(m.name || "")}"><span class="zoom-hint">Zoom</span></button>`).join("") || `<span class="th none"></span>`}</div>
    ${can ? `<details class="dl-edit"><summary>Replace the artwork</summary><form class="form" data-matart="${esc(m.code)}"><label class="full">Upload a picture (JPG, PNG or WebP; large is fine, it's for zooming)<input name="artFile" type="file" accept="image/jpeg,image/png,image/webp" required></label><div class="row full"><button class="btn primary">Save artwork</button>${f.art ? `<button type="button" class="btn ghost" data-artreset="${esc(m.code)}">Go back to the catalogue picture</button>` : ""}</div></form></details>` : ""}`;
  }
  /* Zoom viewer: scroll or pinch to zoom, drag to move, double-click to toggle, Esc to close */
  function openZoom(src) {
    const ov = document.createElement("div");
    ov.className = "zoom-ov";
    ov.setAttribute("role", "dialog");
    ov.setAttribute("aria-label", "Artwork zoom");
    ov.innerHTML = `<div class="zoom-bar"><button class="btn" data-z="out" aria-label="Zoom out">−</button><span class="zoom-pct">100%</span><button class="btn" data-z="in" aria-label="Zoom in">+</button><button class="btn" data-z="fit">Fit</button><a class="btn" href="${esc(src)}" target="_blank" rel="noopener">Open full size</a><button class="btn primary" data-z="close">Close</button></div><div class="zoom-stage"><img src="${esc(src)}" alt="" draggable="false"></div>`;
    document.body.appendChild(ov);
    const img = ov.querySelector("img"),
      pct = ov.querySelector(".zoom-pct");
    let k = 1,
      x = 0,
      y = 0,
      drag = null;
    const pts = new Map();
    let pinch = 0;
    const draw = () => {
      img.style.transform = `translate(${x}px,${y}px) scale(${k})`;
      pct.textContent = Math.round(k * 100) + "%";
    };
    const zoom = (f, cx = 0, cy = 0) => {
      const nk = Math.min(12, Math.max(1, k * f));
      x = cx - ((cx - x) * nk) / k;
      y = cy - ((cy - y) * nk) / k;
      k = nk;
      if (k === 1) x = y = 0;
      draw();
    };
    const centre = e => {
      const r = ov.querySelector(".zoom-stage").getBoundingClientRect();
      return [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2];
    };
    const close = () => {
      ov.remove();
      document.removeEventListener("keydown", key);
    };
    const key = e => {
      if (e.key === "Escape") close();
      if (e.key === "+" || e.key === "=") zoom(1.25);
      if (e.key === "-") zoom(0.8);
    };
    document.addEventListener("keydown", key);
    ov.addEventListener("click", e => {
      const b = e.target.closest("[data-z]");
      if (b) {
        const z = b.dataset.z;
        if (z === "close") close();
        if (z === "in") zoom(1.4);
        if (z === "out") zoom(1 / 1.4);
        if (z === "fit") {
          k = 1;
          x = y = 0;
          draw();
        }
      } else if (e.target === ov) close();
    });
    const stage = ov.querySelector(".zoom-stage");
    stage.addEventListener(
      "wheel",
      e => {
        e.preventDefault();
        zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, ...centre(e));
      },
      { passive: false }
    );
    stage.addEventListener("dblclick", e => {
      if (k > 1) {
        k = 1;
        x = y = 0;
        draw();
      } else zoom(3, ...centre(e));
    });
    stage.addEventListener("pointerdown", e => {
      stage.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      drag = [e.clientX - x, e.clientY - y];
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        pinch = Math.hypot(a[0] - b[0], a[1] - b[1]);
      }
    });
    stage.addEventListener("pointermove", e => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch) zoom(d / pinch);
        pinch = d;
        return;
      }
      if (drag && k > 1) {
        x = e.clientX - drag[0];
        y = e.clientY - drag[1];
        draw();
      }
    });
    const up = e => {
      pts.delete(e.pointerId);
      if (pts.size < 2) pinch = 0;
      if (!pts.size) drag = null;
    };
    stage.addEventListener("pointerup", up);
    stage.addEventListener("pointercancel", up);
    ov.querySelector('[data-z="close"]').focus();
  }

  /* File naming: CODE_Name_Region_Language_vNN_MMYY_web|INP.pdf, built for you on each material */
  const LANG_CODE = {
    English: "EN",
    German: "DE",
    Czech: "CS",
    Russian: "RU",
    Spanish: "ES",
    Danish: "DA",
    Finnish: "FI",
    Turkish: "TR",
    Portuguese: "PT",
    Serbian: "SR",
    Swedish: "SV",
    Dutch: "NL",
    French: "FR",
    Italian: "IT",
    Norwegian: "NO",
    Polish: "PL",
  };
  const REGION_CODE = { "Nordic Labs region": "NL", "dnalife region": "DL", "Dual branded": "DUAL" };
  const CODE_PREFIX = [
    ["Roll-up and large banners", "BN"],
    ["Brochures & flyers", "BR"],
    ["Clinical handouts & guides", "CL"],
    ["Posters", "PO"],
    ["Price lists", "PL"],
    ["Special offer forms", "SO"],
    ["Stands, merchandise & extras", "MI"],
    ["Digital assets", "DA"],
    ["Made for events", "EM"],
  ];
  const cleanName = n =>
    String(n || "")
      .replace(/\s*[–—-]\s*/g, " ")
      .replace(/[^\p{L}\p{N} &+]/gu, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 60);
  function fileBase(m, ver, mmyy) {
    const lang = LANG_CODE[m.language] || (m.language ? String(m.language).slice(0, 2).toUpperCase() : "EN");
    const reg = REGION_CODE[matRegion(m)] || "";
    return [m.code, cleanName(m.name), reg, lang, "v" + String(ver || 1).padStart(2, "0"), mmyy].filter(Boolean).join("_");
  }
  const nowMMYY = () => {
    const d = new Date();
    return String(d.getMonth() + 1).padStart(2, "0") + String(d.getFullYear()).slice(2);
  };
  function nextCode(prefix) {
    let max = 0;
    for (const c of Object.keys(MAT)) {
      const m = c.match(new RegExp("^" + prefix + "-(\\d+)$"));
      if (m) max = Math.max(max, +m[1]);
    }
    for (const c of D.newcodes || []) {
      const m = String(c.id).match(new RegExp("^" + prefix + "-(\\d+)$"));
      if (m) max = Math.max(max, +m[1]);
    }
    return prefix + "-" + String(max + 1).padStart(3, "0");
  }
  function namingBox(m) {
    const base = fileBase(m, 1, nowMMYY());
    return `<details class="dl-edit naming" data-naming="${esc(m.code)}"><summary>File names for this material</summary>
    <div class="row" style="margin:10px 0"><label class="small">Version<input name="ver" type="number" min="1" value="1" style="width:80px"></label><label class="small">Month and year<input name="mmyy" value="${nowMMYY()}" maxlength="4" style="width:90px" placeholder="MMYY"></label></div>
    <div class="fname"><code data-fn="web">${esc(base)}_web.pdf</code><button type="button" class="btn ghost" data-copyfn="web">Copy</button></div>
    <div class="fname"><code data-fn="INP">${esc(base)}_INP.pdf</code><button type="button" class="btn ghost" data-copyfn="INP">Copy</button></div>
    <p class="small muted">Save these in the material's <b>Final</b> folder. Anything in Drafts, or with "draft" in the name, is ignored.</p></details>`;
  }
  function openNamingGuide() {
    const rows = CODE_PREFIX.map(
      ([cat, pre]) => `<tr><td>${esc(cat)}</td><td><code>${pre}</code></td><td><b>${esc(nextCode(pre))}</b></td></tr>`
    ).join("");
    openDrawer(
      "How to name files",
      `<p>Every file name has the same parts, in this order, joined with underscores:</p>
    <p><code>BR-054_SNP guides flyer_NL_EN_v02_1126_INP.pdf</code></p>
    <dl class="facts"><dt>BR-054</dt><dd>The material's code. It's on every card and material page in the hub.</dd><dt>SNP guides flyer</dt><dd>A short name.</dd><dt>NL</dt><dd>Region: NL (Nordic Labs: UK, Denmark, Sweden, Portugal, Germany, Finland), DL (dnalife: everywhere else) or DUAL (Canada).</dd><dt>EN</dt><dd>Language: EN, DE, DA, SV, FI, PT, ES, RU, CS, TR…</dd><dt>v02</dt><dd>Version number.</dd><dt>1126</dt><dd>Month and year (November 2026).</dd><dt>INP / web</dt><dd>INP for the print version, web for the online one.</dd></dl>
    <p class="small muted">Open any material and use <b>File names for this material</b> to get its names ready to copy.</p>
    <h3 class="subsec">Codes for new materials</h3><p class="small">A brand-new item takes the next free code in its category. Reserve it here so nobody else uses it.</p>
    <table><thead><tr><th>Category</th><th>Starts with</th><th>Next free code</th></tr></thead><tbody>${rows}</tbody></table>
    ${canW() ? `<form class="form" data-reservecode style="margin-top:14px"><label>Category<select name="pre">${CODE_PREFIX.map(([c, p]) => `<option value="${p}">${esc(c)}</option>`).join("")}</select></label><label class="full">What is it?<input name="name" required placeholder="A5 DNA Sleep patient flyer"></label><button class="btn primary">Reserve the next code</button></form>` : ""}
    ${
      (D.newcodes || []).length
        ? `<h3 class="subsec">Reserved</h3><div class="list">${D.newcodes
            .slice()
            .sort((a, b) => (a.id < b.id ? 1 : -1))
            .map(
              n =>
                `<div class="item" style="cursor:default"><span class="who">${esc(n.id.slice(0, 2))}</span><div><div class="t">${esc(n.id)} · ${esc(n.name)}</div><div class="s">${esc([n.by, n.createdAt && ago(n.createdAt)].filter(Boolean).join(" · "))}</div></div></div>`
            )
            .join("")}</div>`
        : ""
    }`
    );
    requestAnimationFrame(() => {
      const b = $("#drawer-body");
      if (b) b.scrollTop = 0;
      if (document.activeElement) document.activeElement.blur();
    });
  }

  function openMaterial(code) {
    const m = MAT[code] || { code, name: matName(code) },
      s = stockFor(code);
    const usedAt = D.events
      .filter(e => (e.kit || []).some(k => codesIn(k.ref).includes(code)) || codesIn(e.featured).includes(code) || m.eventId === e.id)
      .sort((a, b) => (b.start || "").localeCompare(a.start || ""));
    const has = r => linkedTo(code)(r) || (s && r.stockId === s.id);
    const jobs = D.tasks.filter(has),
      posts = D.social.filter(has),
      prints = D.print.filter(has).sort((a, b) => (b.ordered || "").localeCompare(a.ordered || ""));
    const can = canW() && ["team", "admin"].includes(role());
    const fact = (k, v) => (v ? `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>` : "");
    const openEv = D.events.filter(e => isUpcoming(e)).sort((a, b) => (a.start || "9").localeCompare(b.start || "9"));
    const html = `${matHero(m, can)}
    <dl class="facts">${fact("Code", code)}${fact("Type", [m.cat, m.section].filter(Boolean).join(" · "))}${fact("Format", m.format)}${fact("Brand", m.brand)}${fact("Language", m.language)}${fact("Region", [matRegion(m) && matRegion(m) + " (" + REGION_NOTE[matRegion(m)] + ")", m.region, m.currency].filter(Boolean).join(" · "))}${fact("Version", m.version)}${fact("Status", m.status)}${fact("Stored at", m.storedAt)}${fact("Action needed", m.action)}${fact("Notes", m.notes)}</dl>
    <div style="margin-top:14px">${downloadButtons(m)}</div>
    ${can && !NO_FILES.includes(m.cat) ? namingBox(m) : ""}
    ${s ? `<div class="card tint" style="margin:14px 0"><div class="spread"><span><b>${s.onHand !== "" && s.onHand != null ? esc(s.onHand) : "Not counted"}</b> ${s.onHand !== "" && s.onHand != null ? esc(s.unit || "in stock") : ""}${s.location ? " · " + esc(s.location) : ""}</span><button class="btn ghost" data-open="stock:${esc(s.id)}">Stock record →</button></div></div>` : ""}
    ${
      can
        ? `<div class="row wrap" style="margin:14px 0"><button class="btn primary" data-mact="job|${esc(code)}">New design job</button><button class="btn" data-mact="social|${esc(code)}">Plan a social post</button><button class="btn" data-mact="print|${esc(code)}">Reprint</button><button class="btn" data-mact="translate|${esc(code)}">Translate</button>${["team", "admin"].includes(role()) && canW() ? `<button class="btn ghost" data-mivdr="${esc(code)}">${isNonIvdr(code) ? "Mark as IVDR-compliant" : "Mark as non-IVDR"}</button>` : ""}${["team", "admin"].includes(role()) && canW() ? `<button class="btn ghost" data-mretire="${esc(code)}">${filesFor(code).retired ? "Back in use" : "Mark as retired"}</button>` : ""}${isHubAdmin() ? `<button class="btn ghost danger" data-mhide="${esc(code)}">${filesFor(code).hidden ? "Show in the hub again" : "Remove from the hub"}</button>` : ""}</div>
      ${
        openEv.length
          ? `<form class="kitform" data-kitpick="${esc(code)}" style="margin-bottom:18px"><select name="e" aria-label="Event">${opts(
              openEv.map(e => e.name),
              ""
            )}</select><input name="q" type="number" min="1" placeholder="Qty" aria-label="Quantity" style="max-width:80px"><input name="g" placeholder="Group" aria-label="Group" style="max-width:130px"><button class="btn">Add to kit</button></form>`
          : ""
      }`
        : ""
    }
    ${usedAt.length ? `<h3 class="subsec">Used at</h3><div class="list">${usedAt.map(e => `<div class="item" data-event="${esc(e.id)}"><span class="who">${esc(initials(e.type || "EV"))}</span><div><div class="t">${esc(e.name)}</div><div class="s">${esc(evDates(e))}</div></div></div>`).join("")}</div>` : ""}
    ${jobs.length ? `<h3 class="subsec">Design jobs</h3>${listOr(jobs, t => jobItem(t), "")}` : ""}
    ${posts.length ? `<h3 class="subsec">Social posts</h3>${listOr(posts, p => postItem(p), "")}` : ""}
    ${prints.length ? `<h3 class="subsec">Print history</h3><div class="list">${prints.map(p => `<div class="item" data-open="print:${esc(p.id)}"><div><div class="t">${esc(p.item)}</div><div class="s">${esc([p.qty && Number(p.qty).toLocaleString("en-GB") + " copies", p.printer, fmtDateY(p.ordered)].filter(Boolean).join(" · "))}</div></div><span class="chip">${esc(p.status)}</span></div>`).join("")}</div>` : ""}`;
    openDrawer(m.name || code, html);
  }

  function materialAction(act, code) {
    const m = MAT[code] || {},
      s = stockFor(code);
    const brand = /dnalife/i.test(m.brand || "")
      ? "dnalife"
      : /nordic labs|nordic lab/i.test(m.brand || "")
        ? "Nordic Laboratories"
        : /health/i.test(m.brand || "")
          ? "Nordic Health"
          : "";
    if (act === "translate") return newTJob({ code: code + " · " + (m.name || "") });
    if (act === "job")
      return openRecord("tasks", null, "", {
        title: "Update: " + (m.name || code),
        materials: code,
        section: "Flyers, cheat sheets and online",
        brand,
      });
    if (act === "social") return openRecord("social", null, "", { title: m.name || code, materials: code, status: "Idea" });
    if (act === "print")
      return openRecord("print", null, "", {
        item: m.name || code,
        materials: code,
        stockId: s ? s.id : "",
        status: "To print",
        version: m.language || "",
      });
  }

  /* Email copy of a design request to the studio inbox */
  function mailCopy(v) {
    const to = C.requestEmail;
    if (!to) return;
    const subject = `Design request: ${v.title}`;
    const text = [
      `Request: ${v.title}`,
      v.type && `Type: ${v.type}`,
      v.region && `Market: ${v.region}`,
      v.neededBy && `Needed by: ${fmtDateY(v.neededBy)}`,
      v.qty && `Quantity: ${v.qty}`,
      v.event && `Event: ${v.event}`,
      "",
      v.details || "",
      "",
      `From: ${v.requester || S.me.name}`,
    ]
      .filter(x => x != null && x !== false && x !== 0)
      .join("\n");
    const mail = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
    openDrawer(
      "Request sent",
      `<div class="card tint"><h3>Added to the studio's request list</h3><p class="small">Now send the email copy to ${esc(to)}:</p><a class="btn primary" href="${esc(mail)}" target="_blank" rel="noopener">Email ${esc(to)}</a></div>`
    );
  }

  /* Email signature (the Nordic Signature Studio, part of the hub) */
  /* ── Speakers and Educators ───────────────────────────────
   Speaker text and photos come from speakers/speakers.json. What the team adds (which section,
   extra bio versions, the bio practitioners see, a newer headshot) is kept in the "speakers" collection. */
  let SPK = null,
    spkPub = null,
    spkLoading = false;
  async function loadSpeakers() {
    if (SPK || spkLoading) return;
    spkLoading = true;
    try {
      SPK = await (await fetch("speakers/speakers.json")).json();
    } catch (e) {
      SPK = [];
    }
    if (S.mode === "api" && S.needLogin) {
      try {
        const r = await fetch("/api/public/speakers");
        spkPub = r.ok ? (await r.json()).items : [];
      } catch (e) {
        spkPub = [];
      }
    }
    spkLoading = false;
    render();
  }
  const SPK_GROUPS = [
    ["nordic", "Nordic Group speakers", "Our own clinicians, scientists and educators."],
    ["guest", "Guest speakers", "Practitioners and experts from outside Nordic Group who speak at our events."],
  ];
  const SPK_LANG = {
    en: "English",
    de: "German",
    ru: "Russian",
    da: "Danish",
    sv: "Swedish",
    fi: "Finnish",
    fr: "French",
    es: "Spanish",
    pt: "Portuguese",
    nl: "Dutch",
  };
  const isPrac = () => role() === "customer";
  const spkDoc = id => (isPrac() ? spkPub || [] : D.speakers || []).find(x => x.id === id) || {};
  const spkGuess = s => (/nordic|dnalife/i.test([s.card, s.post, (s.role || {}).en].join(" ")) ? "nordic" : "guest");
  const spkGroups = s => {
    const g = spkDoc(s.id).groups;
    return g && g.length ? g : [spkGuess(s)];
  };
  const spkTitle = s => (s.role || {}).en || s.card || "";
  // The round picture is always the small web image; full-size headshots are a download for colleagues only
  const spkImg = s => "speakers/" + s.img;
  // Bio date code as used on files: MMYY, e.g. 1226 for December 2026
  const mmyy = d => {
    const m = String(d || "").match(/^(\d{4})-(\d{2})/);
    return m ? m[2] + m[1].slice(2) : "";
  };
  const words = t => (String(t).match(/\S+/g) || []).length;
  // Every bio version: the original text (one per language) plus any the team has added
  function spkBios(s) {
    const out = Object.entries(s.bio || {}).map(([l, p]) => ({
      id: "orig-" + l,
      label: (l === "en" && s.bioLabel) || (s.bioLabels || {})[l] || "Full biography" + (l !== "en" ? ` (${SPK_LANG[l] || l})` : ""),
      lang: l,
      text: p.join("\n\n"),
      orig: true,
      date: s.bioDate || "",
    }));
    // Versions kept with the speaker list (s.bios), then any the team has added in the hub
    const gone = new Set((spkDoc(s.id).archivedIds || []).map(a => a.id));
    return out
      .concat(
        (s.bios || []).map(b => ({ ...b, lang: b.lang || "en", fixed: true })),
        (spkDoc(s.id).bios || []).map(b => ({ ...b, lang: b.lang || "en" }))
      )
      .filter(b => !gone.has(b.id));
  }
  // The bio practitioners see. Without a choice: the original bio, in every language it has.
  function spkPublicBios(s) {
    const d = spkDoc(s.id);
    if (isPrac() && d.pub) return [d.pub];
    const all = spkBios(s),
      pid = d.publicBio || s.publicBio || "",
      pick = pid && all.find(b => b.id === pid);
    return pick ? [pick] : all.filter(b => b.orig);
  }
  const paras = t =>
    String(t)
      .split(/\n\s*\n/)
      .map(p => `<p>${esc(p.trim())}</p>`)
      .join("");
  V.speakers = () => {
    loadSpeakers();
    const head = `<div class="spread" style="margin-bottom:14px">${title("Speakers and", "Educators", isPrac() ? "The practitioners and experts who present at our education events. Select a speaker to read their bio." : "Everyone who speaks at our education events. Select a speaker for their bio" + (isPrac() ? "." : ", and to download bios of different lengths and their headshot."))}<button class="btn ghost" id="copy-speakers">Copy link to this page</button></div>`;
    if (!SPK) return head + `<p class="muted">Loading speakers…</p>`;
    const q = (state.spkQ || "").toLowerCase(),
      g = state.spkG || "";
    const match = s => !q || [s.name, s.post, s.card, spkTitle(s)].join(" ").toLowerCase().includes(q);
    const isGone = s => !!spkDoc(s.id).removed;
    const removed = SPK.filter(isGone);
    const sorted = SPK.filter(s => !isGone(s)).sort((a, b) => (a.last || a.name).localeCompare(b.last || b.name, "en"));
    const fold = t => String(t).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/æ/gi, "ae").replace(/ø/gi, "o").toUpperCase();
    const letterOf = s => fold(s.last || s.name).charAt(0);
    const card = (s, grp) => {
      const both = spkGroups(s).length > 1,
        guess = !(spkDoc(s.id).groups || []).length;
      return `<button class="spkc" data-spk="${esc(s.id)}"><img class="av" src="${esc(spkImg(s))}" alt="" loading="lazy"><span><h3>${esc(s.name)}${s.post ? ` <small>${esc(s.post)}</small>` : ""}</h3><p>${esc(s.card || spkTitle(s))}</p>${!isPrac() && (both || guess) ? `<span class="tags">${both ? `<em class="chip">${grp === "nordic" ? "Also a guest speaker" : "Also Nordic Group"}</em>` : ""}${guess ? `<em class="chip muted" title="Worked out from their job title. Open the speaker to confirm.">Section not confirmed</em>` : ""}</span>` : ""}</span></button>`;
    };
    const shown = SPK_GROUPS.filter(([k]) => !g || g === k).map(([k, h, sub]) => [
      k,
      h,
      sub,
      sorted.filter(s => spkGroups(s).includes(k) && match(s)),
    ]);
    const used = new Set(shown.flatMap(([, , , list]) => list.map(letterOf)));
    const total = new Set(shown.flatMap(([, , , list]) => list.map(s => s.id))).size;
    const bar = `<div class="spk-panel"><input id="spk-q" type="search" placeholder="Search by name, role or organisation" value="${esc(state.spkQ || "")}" aria-label="Search speakers"><span class="count">${total} ${total === 1 ? "speaker" : "speakers"}</span>
    <div class="seg">${[
      ["", "Everyone"],
      ["nordic", "Nordic Group"],
      ["guest", "Guest speakers"],
    ]
      .map(([k, l]) => `<button class="btn ${g === k ? "primary" : "ghost"}" data-spkg="${k}">${l}</button>`)
      .join("")}</div></div>
    <nav class="spk-az" aria-label="Jump to letter">${"ABCDEFGHIJKLMNOPQRSTUVWXYZ"
      .split("")
      .map(L => `<button data-spkaz="${L}"${used.has(L) ? "" : " disabled"}>${L}</button>`)
      .join("")}</nav>`;
    const sections = shown
      .map(([k, h, sub, list]) => {
        const by = {};
        for (const s of list) (by[letterOf(s)] = by[letterOf(s)] || []).push(s);
        return `<section class="spk-sec"><h2 class="spk-sech">${h} <small>${list.length}</small></h2><p class="muted small" style="margin:2px 0 0">${sub}</p>${
          list.length
            ? `<div class="spk-list">${Object.keys(by)
                .sort()
                .map(L => `<div class="spk-group" id="spk-${k}-${L}"><h2>${L}</h2>${by[L].map(s => card(s, k)).join("")}</div>`)
                .join("")}</div>`
            : `<div class="empty">No one matches.</div>`
        }</section>`;
      })
      .join("");
    const bin =
      !isPrac() && isHubAdmin() && removed.length
        ? `<details class="card" style="margin-top:22px"><summary><b>Deleted speakers</b> <small class="muted">${removed.length} · only you can see these</small></summary>
    <ul class="spk-dl">${removed.map(s => `<li><span><b>${esc(s.name)}</b> <small class="muted">deleted ${esc(fmtDateY(spkDoc(s.id).removedAt))}</small></span><span class="row"><button class="btn ghost" data-spkrestore="${esc(s.id)}">Restore</button></span></li>`).join("")}</ul></details>`
        : "";
    return head + bar + sections + bin;
  };
  function openSpeaker(id) {
    const s = (SPK || []).find(x => x.id === id);
    if (!s) return;
    const d = spkDoc(s.id),
      team = !isPrac(),
      edit = team && canW() && isTeam();
    const shot = spkImg(s),
      hires = d.headshot && safeUrl(d.headshot) ? d.headshot : s.headshot ? "speakers/" + s.headshot : shot,
      bios = spkBios(s),
      pubs = spkPublicBios(s),
      pubId = d.publicBio || s.publicBio || "";
    const fileBios = Object.entries(s.bio || {})
      .map(([l, p]) => ({
        id: "orig-" + l,
        label: (l === "en" && s.bioLabel) || "Full biography" + (l !== "en" ? ` (${SPK_LANG[l] || l})` : ""),
        lang: l,
        text: p.join("\n\n"),
      }))
      .concat((s.bios || []).map(b => ({ ...b, lang: b.lang || "en" })));
    const archived = (s.archived || [])
      .map(b => ({ ...b, fixed: true }))
      .concat(
        (d.archived || []).map(b => ({ ...b, fromHub: true })),
        (d.archivedIds || [])
          .map(a => {
            const b = fileBios.find(x => x.id === a.id);
            return b && { ...b, archivedAt: a.archivedAt, fromFile: true };
          })
          .filter(Boolean)
      );
    const fileName = b =>
      `${s.name} - ${b.label} - ${words(b.text)} words${mmyy(b.date) ? " - " + mmyy(b.date) : ""}.txt`.replace(/[\\/:*?"<>|]/g, "");
    openDrawer(
      s.name,
      `<div class="spk-head"><img class="av" src="${esc(shot)}" alt=""><div><h2>${esc(s.name)}</h2>${s.post ? `<p class="post">${esc(s.post)}</p>` : ""}<p>${esc(spkTitle(s))}</p></div></div>
    ${pubs.map(b => `${pubs.length > 1 ? `<h4 style="margin:16px 0 4px">${esc(SPK_LANG[b.lang] || "")}</h4>` : ""}<div class="spk-bio">${paras(b.text)}</div>`).join("")}
    ${
      team
        ? `<section class="card tint" style="margin-top:20px"><h3>For Nordic colleagues</h3><p class="small muted">Practitioners don't see this part.${pubId ? "" : ` They see ${esc(s.bioLabel ? s.bioLabel.split(" (")[0] : "the full biography")}.`}</p>
      <ul class="spk-dl">${bios
        .slice()
        .sort((x, y) => words(y.text) - words(x.text))
        .map(
          b => `<li><span><b>${esc(b.label)}, ${words(b.text)} words</b>${mmyy(b.date) ? ` <small class="muted">· ${mmyy(b.date)}</small>` : ""}${b.lang !== "en" ? ` <small class="muted">${esc(SPK_LANG[b.lang] || b.lang)}</small>` : ""}${(pubId ? pubId === b.id : b.orig) ? ` <em class="wc">practitioners see this</em>` : ""}</span>
        <span class="row"><button class="btn ghost" data-spkcopy="${esc(b.id)}">Copy</button><button class="btn ghost" data-spkdl="${esc(b.id)}">Download</button>${edit ? `<button class="btn ghost" data-spkdel="${esc(b.id)}" aria-label="Archive ${esc(b.label)}">Archive</button>` : ""}</span></li>`
        )
        .join("")}
        ${archived.length ? `<li class="spk-arch"><div><h4 style="margin:6px 0 0">Archived biographies <small class="muted">(${archived.length})</small></h4><p class="small muted" style="margin:2px 0 0">Older versions kept for reference. Practitioners never see these.</p><ul class="spk-dl arch">${archived.map(b => `<li><span><b>${esc(b.label)}, ${words(b.text)} words</b>${mmyy(b.date) ? ` <small class="muted">· ${mmyy(b.date)}</small>` : ""} <small class="muted">${b.lang !== "en" ? esc(SPK_LANG[b.lang] || b.lang) : ""}${b.archivedAt ? " · archived " + esc(fmtDateY(b.archivedAt)) : ""}</small></span><span class="row"><button class="btn ghost" data-spkcopy="${esc(b.id)}">Copy</button><button class="btn ghost" data-spkdl="${esc(b.id)}">Download</button>${edit && (b.fromHub || b.fromFile) ? `<button class="btn ghost" data-spkunarch="${esc(b.id)}">Bring back</button>` : ""}</span></li>`).join("")}</ul></div></li>` : ""}
        <li><span><b>Headshot</b> <small class="muted">${d.headshot ? esc(d.headshotName || "latest upload") : s.headshot ? esc(s.headshotName || "high resolution") : "web size only, 320 × 320 px"}</small></span><span class="row"><a class="btn ghost" href="${esc(hires)}" download="${esc(s.name)} headshot.jpg">Download</a></span></li></ul></section>`
        : ""
    }
    ${
      edit
        ? `<form class="card" id="spk-form" style="margin-top:16px"><h3>Change this speaker</h3>
      <fieldset style="border:0;padding:0;margin:0 0 12px"><legend class="small"><b>Show them under</b></legend>${SPK_GROUPS.map(([k, h]) => `<label style="flex-direction:row;gap:8px;align-items:center"><input type="checkbox" name="grp" value="${k}"${spkGroups(s).includes(k) ? " checked" : ""} style="width:20px;height:20px"> ${h}</label>`).join("")}</fieldset>
      <label>Bio practitioners see<select name="publicBio"><option value="">${Object.keys(s.bio || {}).length > 1 ? "Original bio in every language" : esc(s.bioLabel || "Full biography")}</option>${bios
        .filter(b => !(b.orig && b.lang === "en" && Object.keys(s.bio || {}).length === 1))
        .map(b => `<option value="${esc(b.id)}"${pubId === b.id ? " selected" : ""}>${esc(b.label)}, ${words(b.text)} words</option>`)
        .join("")}</select></label>
      <details style="margin:12px 0"><summary><b>Add a bio version</b> (short, medium, for a programme…)</summary>
        <label>Name<input name="nlabel" placeholder="For example: Short bio, 50 words"></label>
        <label>Language<select name="nlang">${Object.entries(SPK_LANG)
          .map(([k, l]) => `<option value="${k}">${l}</option>`)
          .join("")}</select></label>
        <label>Text<textarea name="ntext" rows="6" placeholder="Paste the bio here. Leave a blank line between paragraphs."></textarea></label></details>
      <label>Newer headshot<input name="headshot" type="url" placeholder="Paste a link to a high-resolution photo" value="${esc(d.headshot || "")}"></label>
      <label class="small">or upload one<input name="shotfile" type="file" accept="image/*"></label>
      <div class="row" style="margin-top:10px;justify-content:space-between"><button class="btn primary">Save</button>${isHubAdmin() ? `<button type="button" class="btn ghost danger" data-spkremove="${esc(s.id)}">Delete speaker</button>` : ""}</div></form>`
        : ""
    }`,
      body => {
        const byId = k => bios.find(b => b.id === k) || archived.find(b => b.id === k);
        // One handler per open speaker: assigning (not adding) replaces the previous speaker's handler,
        // so a click can never act on a speaker opened earlier
        body.onclick = async e => {
          const t = e.target;
          if (t.dataset.spkcopy) {
            try {
              await navigator.clipboard.writeText(byId(t.dataset.spkcopy).text);
              toast("Bio copied");
            } catch (err) {
              toast("Couldn't copy here");
            }
          }
          if (t.dataset.spkdl) {
            const b = byId(t.dataset.spkdl);
            const a = document.createElement("a");
            a.href = URL.createObjectURL(
              new Blob(
                [
                  [
                    s.name + (s.post ? ", " + s.post : ""),
                    spkTitle(s),
                    `${b.label} · ${words(b.text)} words${mmyy(b.date) ? " · " + mmyy(b.date) : ""}`,
                    "",
                    b.text,
                    "",
                  ].join("\n"),
                ],
                { type: "text/plain;charset=utf-8" }
              )
            );
            a.download = fileName(b);
            document.body.appendChild(a);
            a.click();
            setTimeout(() => {
              URL.revokeObjectURL(a.href);
              a.remove();
            }, 500);
          }
          if (t.dataset.spkdel) {
            const bid = t.dataset.spkdel,
              target = bios.find(b => b.id === bid);
            if (bios.length < 2) {
              toast("Add another bio first: each speaker needs at least one.");
              return;
            }
            if (pubs.some(b => b.id === bid)) {
              toast("Practitioners see this bio. Pick a different one under \u201cBio practitioners see\u201d first, then archive it.");
              return;
            }
            if (target && (target.orig || target.fixed)) {
              await guard(
                S.save(
                  "speakers",
                  { id: s.id, archivedIds: (d.archivedIds || []).concat([{ id: bid, archivedAt: today() }]) },
                  "Archived a bio for " + s.name
                ),
                "Moved to the archive"
              );
              openSpeaker(s.id);
              return;
            }
            const gone = (d.bios || []).find(b => b.id === bid),
              left = (d.bios || []).filter(b => b.id !== bid),
              wasPub = d.publicBio === bid;
            await guard(
              S.save(
                "speakers",
                {
                  id: s.id,
                  bios: left,
                  archived: (d.archived || []).concat(gone ? [{ ...gone, archivedAt: today() }] : []),
                  publicBio: wasPub ? "" : d.publicBio || "",
                  pub: wasPub ? null : d.pub || null,
                },
                "Archived a bio for " + s.name
              ),
              wasPub ? "Archived. Practitioners now see the full biography." : "Moved to the archive"
            );
            openSpeaker(s.id);
          }
          if (t.dataset.spkremove) {
            if (!t.dataset.sure) {
              t.dataset.sure = "1";
              t.textContent = `Tap again to delete ${s.name}`;
              t.insertAdjacentHTML(
                "afterend",
                `<small class="muted" style="display:block;margin-top:6px">They'll disappear from the page for everyone, including practitioners. You can restore them from "Deleted speakers" at the bottom of the page.</small>`
              );
              return;
            }
            await guard(
              S.save("speakers", { id: s.id, removed: true, removedAt: today() }, "Deleted speaker " + s.name),
              s.name + " deleted"
            );
            closeDrawer();
            render();
            return;
          }
          if (t.dataset.spkunarch) {
            if ((d.archivedIds || []).some(a => a.id === t.dataset.spkunarch)) {
              await guard(
                S.save(
                  "speakers",
                  { id: s.id, archivedIds: d.archivedIds.filter(a => a.id !== t.dataset.spkunarch) },
                  "Brought back a bio for " + s.name
                ),
                "Back in the list"
              );
              openSpeaker(s.id);
              return;
            }
            const back = (d.archived || []).find(b => b.id === t.dataset.spkunarch);
            if (!back) return;
            const b = { ...back };
            delete b.archivedAt;
            await guard(
              S.save(
                "speakers",
                { id: s.id, bios: (d.bios || []).concat([b]), archived: (d.archived || []).filter(x => x.id !== b.id) },
                "Brought back a bio for " + s.name
              ),
              "Back in the list"
            );
            openSpeaker(s.id);
          }
        };
        const f = body.querySelector("#spk-form");
        if (!f)
          return () => {
            body.onclick = null;
          };
        f.onsubmit = async e => {
          e.preventDefault();
          const v = n => f.querySelector(`[name="${n}"]`);
          const groups = [...f.querySelectorAll('[name="grp"]:checked')].map(x => x.value);
          if (!groups.length) {
            toast("Tick at least one section");
            return;
          }
          const doc = {
            id: s.id,
            groups,
            publicBio: v("publicBio").value,
            bios: (d.bios || []).slice(),
            headshot: v("headshot").value.trim(),
            headshotName: d.headshotName || "",
          };
          if (v("ntext").value.trim()) {
            if (!v("nlabel").value.trim()) {
              toast("Give the new bio a name, e.g. Short bio");
              return;
            }
            doc.bios.push({
              id: "b" + Date.now().toString(36),
              label: v("nlabel").value.trim(),
              lang: v("nlang").value,
              text: v("ntext").value.trim(),
              date: today(),
            });
          }
          const file = v("shotfile").files[0];
          if (file) {
            try {
              const assets = window.claude && (await window.claude.use("assets"));
              if (!assets) {
                toast("Uploading isn't available here yet; paste a link instead");
                return;
              }
              toast("Uploading " + file.name + "…");
              const r = await assets.upload(file);
              doc.headshot = r.url;
              doc.headshotName = file.name;
            } catch (err) {
              toast("Upload failed");
              return;
            }
          }
          if (doc.headshot && !safeUrl(doc.headshot)) {
            toast("That headshot link doesn't look right");
            return;
          }
          // Practitioners get only what they need, worked out here so the server can hand it out without a login
          const all = bios.concat(doc.bios.filter(b => !bios.some(x => x.id === b.id))),
            pick = doc.publicBio && all.find(b => b.id === doc.publicBio);
          doc.pub = pick ? { label: pick.label, lang: pick.lang, text: pick.text } : null;
          await guard(S.save("speakers", doc, "Updated speaker " + s.name), "Saved");
          openSpeaker(s.id);
        };
        return () => {
          body.onclick = null;
        };
      }
    );
  }
  V.signature = () => {
    const url = safeUrl(C.links.signature);
    return (
      `<div class="spread" style="margin-bottom:14px">${title("Email", "signature", "Fill in your details, pick your brand, and copy a ready-made signature straight into Gmail. The preview updates as you type.")}<a class="btn ghost" href="${esc(url)}" target="_blank" rel="noopener">Open full screen ↗</a></div>` +
      (ownPage(url)
        ? `<iframe class="embed" src="${esc(url)}" title="Email signature studio" allow="clipboard-write"></iframe>`
        : tool(url, "pen", "Nordic Signature Studio", "Make your email signature."))
    );
  };

  /* Practitioner Support page */
  V.sales = () => {
    const mine = D.requests
      .filter(r => r.createdBy === S.me.id || (r.requester && r.requester === S.me.name))
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    return `<div class="hero"><div><h1>Need something <b>designed or printed?</b></h1><p>Send the studio a brief, find event materials, or make your email signature. You'll see the status of your requests below.</p>
    <p class="row"><button class="btn primary" id="copy-prac">Copy the Practitioner page link</button><a class="btn" href="#customers">See what practitioners see</a></p>
    <p class="small" style="opacity:.85">Send this link to practitioners. It opens their resources page with no login.</p></div><div class="ring"></div></div>
  <div class="grid g2">
    <section class="card"><h2>Send a request</h2>${formHtml(F.requests, { requester: S.me.name !== "You" ? S.me.name : "" })}
      <div class="row" style="margin-top:14px"><button class="btn primary" id="send-req">Send to the studio</button></div>
      <p class="small muted">Once it's saved you'll get a button to email a copy to ${esc(C.requestEmail)}.</p></section>
    <section><h2>Your requests</h2><div class="list">${mine.map(r => `<div class="item" style="cursor:default"><span class="who">${esc(initials(r.type || "R"))}</span><div><div class="t">${esc(r.title)}</div><div class="s">${esc([r.type, r.neededBy && "needed " + fmtDate(r.neededBy), "sent " + ago(r.createdAt)].filter(Boolean).join(" · "))}</div></div><span class="chip ${r.status === "Done" ? "good" : r.status === "New" ? "mute" : "blue"}">${esc(r.status || "New")}</span></div>`).join("") || `<div class="empty">Nothing sent yet.</div>`}</div>
      <div class="grid" style="margin-top:22px"><a class="tool" href="#materials"><span class="shape">${ICON.book}</span><h3>Materials</h3><p>Pick banners, brochures and handouts for your event.</p><span class="go">Open →</span></a><a class="tool" href="#events"><span class="shape">${ICON.box}</span><h3>Events</h3><p>See what's planned and what's in each kit.</p><span class="go">Open →</span></a>${tool(C.links.signature, "pen", "Email signature", "Make your Nordic or dnalife signature.")}</div></section>
  </div>`;
  };

  /* Warehouse portal */
  function toPack() {
    return D.requests.filter(
      r => r.type === "Event materials" && ["Accepted", "In progress"].includes(r.status) && r.pack !== "Dispatched"
    );
  }
  /* ── Stock take: count by location, record damage, see differences, then update stock in one go ── */
  const AUDIT_CATS = [
    "Roll-up banners",
    "Backlit & large banners",
    "Brochures & flyers",
    "Clinical handouts & guides",
    "Posters",
    "Price lists",
    "Special offer forms",
    "Stands, merchandise & extras",
  ];
  /* Country of a stock location: from C.stockCountries if set, otherwise worked out from the name ("UK office" → UK, "Finland lab" → Finland) */
  const COUNTRY_WORDS = {
    uk: "UK",
    "united kingdom": "UK",
    england: "UK",
    denmark: "Denmark",
    finland: "Finland",
    germany: "Germany",
    portugal: "Portugal",
    spain: "Spain",
    canada: "Canada",
    dubai: "UAE",
    uae: "UAE",
    sweden: "Sweden",
    netherlands: "Netherlands",
  };
  const countryOf = loc => {
    const m = (C.stockCountries || {})[loc];
    if (m) return m;
    const l = String(loc || "").toLowerCase();
    for (const [w, c] of Object.entries(COUNTRY_WORDS)) if (new RegExp("\\b" + w + "\\b").test(l)) return c;
    return "";
  };
  const stockCountries = () =>
    [...new Set([...(C.stockLocations || []), ...D.stock.map(x => x.location)].map(countryOf).filter(Boolean))].sort();
  const auditItems = a =>
    D.stock
      .filter(
        s =>
          (!a.country || countryOf(s.location) === a.country) &&
          (!a.location || s.location === a.location) &&
          (!a.category || (s.category || (MAT[s.code] || {}).cat) === a.category)
      )
      .sort((x, y) => (x.category || "").localeCompare(y.category || "") || (x.item || "").localeCompare(y.item || ""));
  const countOf = (a, s) => (D.auditcounts || []).find(c => c.id === a.id + "__" + s.id);
  const expOf = (a, s) => (a.expected && s.id in a.expected ? a.expected[s.id] : s.onHand);
  const numOr = v => (v === "" || v == null ? null : Number(v));
  function auditStats(a) {
    const items = auditItems(a);
    let done = 0,
      diff = 0,
      dmg = 0,
      missing = 0,
      net = 0;
    for (const s of items) {
      const c = countOf(a, s);
      if (!c || c.n === "" || c.n == null) continue;
      done++;
      const e = numOr(expOf(a, s)),
        n = Number(c.n);
      if (e != null && n !== e) {
        diff++;
        net += n - e;
      }
      if (Number(c.damaged) > 0) dmg += Number(c.damaged);
      if (n === 0 && (e || 0) > 0) missing++;
    }
    return { items, done, diff, dmg, missing, net };
  }
  V.audit = () => {
    const a = state.auditId && (D.audits || []).find(x => x.id === state.auditId);
    if (a) return auditPage(a);
    const open = (D.audits || []).filter(x => x.status !== "Done").sort((x, y) => (y.createdAt || "").localeCompare(x.createdAt || ""));
    const past = (D.audits || []).filter(x => x.status === "Done").sort((x, y) => (y.finishedAt || "").localeCompare(x.finishedAt || ""));
    const stale = D.stock.filter(s => !s.lastCounted || Date.now() - new Date(s.lastCounted) > 182 * 864e5);
    const card = x => {
      const st = auditStats(x);
      return `<div class="item" data-audit="${esc(x.id)}"><span class="who">${esc(initials(x.location || "All"))}</span><div><div class="t">${esc(x.name)}</div><div class="s">${esc([x.status === "Done" ? "Finished " + fmtDateY((x.finishedAt || "").slice(0, 10)) : "Started " + ago(x.createdAt), `${st.done} of ${st.items.length} counted`, st.diff && `${st.diff} different`, st.dmg && `${st.dmg} damaged`].filter(Boolean).join(" · "))}</div></div>${x.status === "Done" ? `<span class="chip good">Done</span>` : `<span class="chip blue">In progress</span>`}</div>`;
    };
    return (
      title(
        "Stock",
        "take",
        "Count what's on the shelf, note anything damaged, and the hub shows the differences before it updates the stock levels. Several people can count the same stock take at once."
      ) +
      `<div class="stats" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr))"><span class="stat"><span class="drop">${D.stock.length}</span><span><b>Items</b>in the stock list</span></span><span class="stat"><span class="drop ${stale.length ? "t60" : "t25"}">${stale.length}</span><span><b>Not counted</b>in the last 6 months</span></span><span class="stat"><span class="drop t25">${open.length}</span><span><b>In progress</b>stock takes</span></span></div>
    <div class="grid g2"><section class="card"><h2>Start a stock take</h2>${
      canW()
        ? `<form class="form" data-auditnew>
      <label>Country<select name="country"><option value="">All countries</option>${opts(stockCountries(), "")}</select></label>
      <label>Location<select name="location"><option value="">Everywhere in that country</option>${opts(C.stockLocations, "")}</select></label>
      <label>Type<select name="category"><option value="">Everything</option>${opts(AUDIT_CATS, "")}</select></label>
      <label class="full">Name<input name="name" placeholder="UK office stock take, ${esc(new Date().toLocaleDateString("en-GB", { month: "long", year: "numeric" }))}"></label>
      <button class="btn primary">Start counting</button></form>`
        : `<p class="muted">You can view stock takes but not start one.</p>`
    }</section>
      <section><h2>In progress</h2>${listOr(open, card, "No stock takes in progress.")}<h2 style="margin-top:22px">Finished</h2>${listOr(past.slice(0, 12), card, "None finished yet.")}</section></div>`
    );
  };
  function auditPage(a) {
    const st = auditStats(a),
      done = a.status === "Done",
      show = state.auditShow || "all",
      q = (state.auditQ || "").toLowerCase();
    const rows = st.items.filter(s => {
      const c = countOf(a, s),
        has = c && c.n !== "" && c.n != null;
      if (q && !`${s.item} ${s.code}`.toLowerCase().includes(q)) return false;
      if (show === "todo") return !has;
      if (show === "diff") return has && numOr(expOf(a, s)) !== Number(c.n);
      if (show === "damaged") return c && Number(c.damaged) > 0;
      return true;
    });
    const pct = st.items.length ? Math.round((st.done / st.items.length) * 100) : 0;
    const row = s => {
      const c = countOf(a, s) || {},
        e = expOf(a, s),
        has = c.n !== "" && c.n != null,
        d = has && numOr(e) != null ? Number(c.n) - Number(e) : null;
      return `<tr class="${has ? "counted" : ""}"><td class="with-th">${thumbImg(s)}<span><b>${esc(s.item)}</b><br><span class="muted small">${esc([s.code, s.location].filter(Boolean).join(" · "))}</span></span></td>
      <td class="num">${e === "" || e == null ? "—" : esc(e)}</td>
      <td>${done ? `<b>${has ? esc(c.n) : "—"}</b>` : `<input class="cnt" type="number" min="0" inputmode="numeric" data-count="${esc(s.id)}" value="${has ? esc(c.n) : ""}" aria-label="Counted">`}</td>
      <td>${done ? esc(c.damaged || "") : `<input class="cnt" type="number" min="0" inputmode="numeric" data-damaged="${esc(s.id)}" value="${esc(c.damaged || "")}" aria-label="Damaged">`}</td>
      <td class="num">${d == null ? "" : d === 0 ? `<span class="chip good">✓</span>` : `<span class="chip ${d < 0 ? "hot" : "blue"}">${d > 0 ? "+" : ""}${d}</span>`}</td>
      <td>${done ? esc(c.note || "") : `<input type="text" data-cnote="${esc(s.id)}" value="${esc(c.note || "")}" placeholder="Note" aria-label="Note">`}${c.by ? `<div class="muted small">${esc(c.by)}</div>` : ""}</td></tr>`;
    };
    return `<div class="spread">${title(done ? "Stock take" : "Counting:", a.name, esc([a.location || "Everywhere", a.category || "all types", done ? "finished " + fmtDateY((a.finishedAt || "").slice(0, 10)) + (a.finishedBy ? " by " + a.finishedBy : "") : "started by " + (a.startedBy || "") + " " + ago(a.createdAt)].join(" · ")))}<div class="row"><button class="btn ghost" data-audit="">All stock takes</button><button class="btn ghost" onclick="window.print()">Print</button>${delBtn("audits", a.id, "stock take")}</div></div>
    <div class="stats" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))"><span class="stat"><span class="drop">${pct}%</span><span><b>${st.done} of ${st.items.length}</b>counted</span></span><span class="stat"><span class="drop ${st.diff ? "t60" : "t25"}">${st.diff}</span><span><b>Different</b>from the hub</span></span><span class="stat"><span class="drop ${st.net < 0 ? "hot" : "t25"}">${st.net > 0 ? "+" : ""}${st.net}</span><span><b>Net change</b>in copies</span></span><span class="stat"><span class="drop ${st.dmg ? "hot" : "t25"}">${st.dmg}</span><span><b>Damaged</b>to write off</span></span><span class="stat"><span class="drop ${st.missing ? "hot" : "t25"}">${st.missing}</span><span><b>Missing</b>counted 0</span></span></div>
    <div class="row" style="margin:14px 0"><input id="audit-q" type="search" placeholder="Find an item…" value="${esc(state.auditQ || "")}" style="max-width:260px"><div class="seg">${[
      ["all", "All"],
      ["todo", "Still to count"],
      ["diff", "Different"],
      ["damaged", "Damaged"],
    ]
      .map(([k, l]) => `<button class="btn ${show === k ? "primary" : "ghost"}" data-ashow="${k}">${l}</button>`)
      .join("")}</div>
      ${!done && canW() ? `<button class="btn primary" data-auditfinish="${esc(a.id)}" style="margin-left:auto">Finish and update stock</button>` : ""}</div>
    ${rows.length ? `<div class="table-wrap"><table class="audit"><thead><tr><th>Item</th><th class="num">In the hub</th><th>Counted</th><th>Damaged</th><th class="num">Difference</th><th>Note</th></tr></thead><tbody>${rows.map(row).join("")}</tbody></table></div>` : `<div class="empty">${st.items.length ? "Nothing here with this filter." : "No stock items at this location yet. Add them on the Stock page."}</div>`}
    <p class="small muted" style="margin-top:12px">Count usable copies in "Counted". Put anything torn, faded or out of date in "Damaged": it's recorded and not added to stock. Counts save as you go.</p>`;
  }
  async function saveCount(sid, field, val) {
    const a = (D.audits || []).find(x => x.id === state.auditId);
    if (!a || a.status === "Done") return;
    const id = a.id + "__" + sid,
      cur = (D.auditcounts || []).find(c => c.id === id) || {};
    try {
      await S.quiet("auditcounts", { ...cur, id, audit: a.id, stockId: sid, [field]: val, by: S.me.name, at: new Date().toISOString() });
    } catch (e) {
      toast("Couldn't save that count: " + (e.message || "try again"));
    }
  }
  async function finishAudit(a) {
    const st = auditStats(a);
    let changed = 0;
    for (const s of st.items) {
      const c = countOf(a, s);
      if (!c || c.n === "" || c.n == null) continue;
      const n = Number(c.n),
        cur = Number(s.onHand || 0),
        why = `Stock take “${a.name}”: counted ${n}${Number(c.damaged) > 0 ? `, ${c.damaged} damaged written off` : ""}${c.note ? " · " + c.note : ""}`;
      if (!counted(s) || n !== cur) {
        await S.save("stock", { id: s.id, onHand: n, lastCounted: today() });
        await S.comment("stock", s, `${cur} → ${n} · ${why}`);
        changed++;
      } else await S.quiet("stock", { id: s.id, lastCounted: today() });
    }
    await S.save(
      "audits",
      {
        id: a.id,
        status: "Done",
        finishedAt: new Date().toISOString(),
        finishedBy: S.me.name,
        summary: {
          counted: st.done,
          items: st.items.length,
          different: st.diff,
          net: st.net,
          damaged: st.dmg,
          missing: st.missing,
          changed,
        },
      },
      "Finished stock take " + a.name
    );
    toast(`Stock updated for ${changed} item${changed === 1 ? "" : "s"}`);
  }

  /* ── Translations: jobs for translators, with the source file, the spreadsheet and the translated text in one place ── */
  const T_ST = C.translationStatuses || [
    "To translate",
    "In translation",
    "Ready for check",
    "Changes needed",
    "Approved",
    "Laid out",
    "Done",
  ];
  const T_CHIP = {
    "To translate": "mute",
    "In translation": "blue",
    "Ready for check": "hot",
    "Changes needed": "warn",
    Approved: "good",
    "Laid out": "blue",
    Done: "good",
  };
  const tOpen = t => !["Done"].includes(t.status);
  const translatorNames = () => (C.translators || []).map(t => t.name);
  function tRow(t, mine) {
    const m = MAT[t.code] || {};
    return `<div class="item" data-tjob="${esc(t.id)}">${thumbImg({ code: t.code }, "th")}<div><div class="t">${esc(t.title || m.name || t.code || "Translation")}</div><div class="s">${esc([t.code, [t.from || "EN", t.to].filter(Boolean).join(" → "), !mine && t.translator, t.due && "due " + fmtDate(t.due), t.words && t.words + " words"].filter(Boolean).join(" · "))}</div></div><span class="chip ${T_CHIP[t.status] || ""}">${esc(t.status || "To translate")}</span></div>`;
  }
  V.translations = () => {
    const L = state.tLang || "",
      W = state.tWho || "";
    const all = (D.translations || []).filter(t => (state.tDone || tOpen(t)) && (!L || t.to === L) && (!W || t.translator === W));
    const langs = [...new Set([...(C.translationLanguages || []), ...(D.translations || []).map(t => t.to)].filter(Boolean))];
    const late = all.filter(t => tOpen(t) && t.due && t.due < today());
    const toCheck = all.filter(t => t.status === "Ready for check");
    return `<div class="spread">${title("Translations", "", "Translation jobs for every language: what's with which translator, what's ready for checking and what still needs laying out. Translators see only their own jobs.")}<div class="row">${isTeam() ? `<a class="btn ghost" href="#translator">What translators see</a>` : ""}${canW() && isTeam() ? `<button class="btn primary" data-tnew>New translation job</button>` : ""}</div></div>
    <div class="stats" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr))"><span class="stat"><span class="drop">${all.filter(tOpen).length}</span><span><b>Open</b>translation jobs</span></span><span class="stat"><span class="drop ${toCheck.length ? "hot" : "t25"}">${toCheck.length}</span><span><b>Ready for check</b>waiting on the team</span></span><span class="stat"><span class="drop ${late.length ? "hot" : "t25"}">${late.length}</span><span><b>Overdue</b></span></span><span class="stat"><span class="drop t60">${all.filter(t => t.status === "Approved").length}</span><span><b>To lay out</b>approved text</span></span></div>
    <div class="row" style="margin:12px 0"><select id="t-lang" aria-label="Language" style="width:auto"><option value="">All languages</option>${opts(langs, L)}</select><select id="t-who" aria-label="Translator" style="width:auto"><option value="">All translators</option>${opts(translatorNames(), W)}</select><label class="small"><input type="checkbox" id="t-done"${state.tDone ? " checked" : ""}> Show done</label></div>
    <div class="board">${T_ST.filter(s => state.tDone || s !== "Done")
      .map(s => {
        const its = all.filter(t => (t.status || "To translate") === s);
        return `<div class="col"><h3>${esc(s)}<span>${its.length}</span></h3>${its.map(t => `<div class="job" data-tjob="${esc(t.id)}"><div class="t">${esc(t.title || matName(t.code) || "Translation")}</div><div class="meta"><span class="chip">${esc([t.from || "EN", t.to].filter(Boolean).join(" → "))}</span>${(t.segments || []).length ? `<span class="small muted">${tProgress(t).done}/${tProgress(t).n}</span>` : ""}${t.due ? `<span${t.due < today() ? ' style="color:var(--red)"' : ""}>${esc(fmtDate(t.due))}</span>` : ""}${t.translator ? `<span class="who" style="margin-left:auto" title="${esc(t.translator)}">${esc(initials(t.translator))}</span>` : ""}</div></div>`).join("")}</div>`;
      })
      .join("")}</div>
    <h2 style="margin-top:28px">Translators</h2><div class="grid g3">${
      (C.translators || [])
        .map(p => {
          const n = (D.translations || []).filter(t => tOpen(t) && t.translator === p.name).length;
          return `<div class="card"><b>${esc(p.name)}</b><div class="muted small">${esc((p.languages || []).join(", "))}${p.email ? " · " + esc(p.email) : ""}</div><div class="small" style="margin-top:6px">${pl(n, "open job")}</div></div>`;
        })
        .join("") || `<div class="empty">Add translators in the hub's settings (config.js).</div>`
    }</div>`;
  };
  /* The translator's own page */
  V.translator = () => {
    const me = S.me.name,
      preview = S.mode !== "api" && !translatorNames().includes(me);
    const who = preview ? state.tAs || translatorNames()[0] || "" : me;
    const mine = (D.translations || []).filter(t => t.translator === who).sort((a, b) => ((a.due || "9") > (b.due || "9") ? 1 : -1));
    const open = mine.filter(tOpen),
      done = mine.filter(t => !tOpen(t));
    return `<div class="hero"><div><h1>Your <b>translations</b></h1><p>Each job has the original file and the translation spreadsheet. Translate, attach your file or paste the link, then send it for checking. The studio will tell you if anything needs changing.</p>${preview ? `<p><label class="small">Previewing as <select id="t-as" style="width:auto">${opts(translatorNames(), who)}</select></label></p>` : ""}</div><div class="ring"></div></div>
    <div class="grid g2"><section><h2>To do <span class="muted small">${open.length}</span></h2>${listOr(open, t => tRow(t, true), "Nothing waiting for you. Thank you!")}</section>
    <section><h2>Finished</h2>${listOr(done.slice(0, 20), t => tRow(t, true), "Finished jobs appear here.")}</section></div>`;
  };
  function openTJob(id) {
    const t = (D.translations || []).find(x => x.id === id);
    if (!t) return;
    const m = MAT[t.code] || {},
      f = filesFor(t.code),
      src = safeUrl(t.source || f.web || f.print),
      sheet = safeUrl(t.sheet),
      out = safeUrl(t.result);
    const team = ["team", "admin"].includes(role()),
      isT = role() === "translator";
    const btn = (st, label, cls = "") => `<button class="btn ${cls}" data-tset="${esc(t.id)}|${esc(st)}">${esc(label)}</button>`;
    const actions = team
      ? (t.status === "Ready for check"
          ? btn("Approved", "Approve the translation", "primary") + btn("Changes needed", "Send back with changes")
          : "") +
        (t.status === "Approved" ? btn("Laid out", "Mark as laid out", "primary") : "") +
        (t.status === "Laid out" ? btn("Done", "Done", "primary") : "")
      : (["To translate", "Changes needed"].includes(t.status || "To translate") ? btn("In translation", "Start", "primary") : "") +
        (["In translation", "Changes needed"].includes(t.status) ? btn("Ready for check", "Send for checking", "primary") : "");
    openDrawer(
      t.title || m.name || "Translation",
      `${m.thumb ? `<div class="mat-hero"><button type="button" class="zoomable" data-zoom="${esc(m.thumb)}"><img src="${esc(m.thumb)}" alt=""><span class="zoom-hint">Zoom</span></button></div>` : ""}
    <dl class="facts"><dt>Status</dt><dd><span class="chip ${T_CHIP[t.status] || ""}">${esc(t.status || "To translate")}</span></dd><dt>Material</dt><dd>${esc([t.code, m.name].filter(Boolean).join(" · ") || "—")}</dd><dt>Language</dt><dd>${esc([t.from || "English", t.to].filter(Boolean).join(" → "))}</dd><dt>Translator</dt><dd>${esc(t.translator || "Not assigned")}</dd><dt>Due</dt><dd>${esc(t.due ? fmtDateY(t.due) : "—")}</dd>${t.words ? `<dt>Words</dt><dd>${esc(t.words)}</dd>` : ""}${t.notes ? `<dt>Notes</dt><dd>${esc(t.notes)}</dd>` : ""}${t.feedback ? `<dt>Changes asked for</dt><dd>${esc(t.feedback)}</dd>` : ""}</dl>
    <div class="row wrap" style="margin:14px 0"><button class="btn primary" data-tws="${esc(t.id)}">${(t.segments || []).length ? `Open the translation (${tProgress(t).done} of ${tProgress(t).n} lines)` : team ? "Set up the translation" : "Open the translation"}</button>${src ? `<a class="btn" href="${esc(src)}" target="_blank" rel="noopener">Open the original</a>` : ""}${sheet ? `<a class="btn" href="${esc(sheet)}" target="_blank" rel="noopener">Open the translation spreadsheet${t.sheetName ? ": " + esc(t.sheetName) : ""}</a>` : ""}${out ? `<a class="btn" href="${esc(out)}" target="_blank" rel="noopener">Open the translation${t.resultName ? ": " + esc(t.resultName) : ""}</a>` : ""}</div>
    ${canW() || isT ? `<form class="form" data-tresult="${esc(t.id)}"><label class="full">Attach the translated file (Word, PDF, spreadsheet)<input name="file" type="file" accept=".doc,.docx,.pdf,.xlsx,.xls,.csv,.txt,.indd,.idml"></label><label class="full">…or paste a link to it<input name="link" type="url" placeholder="https://docs.google.com/…" value="${esc(/^https?:/.test(t.result || "") ? t.result : "")}"></label><label class="full">Message for the studio<textarea name="msg" rows="2" placeholder="Anything to check, terms you weren't sure of…"></textarea></label><button class="btn">Save</button></form>` : ""}
    ${team && t.status === "Ready for check" ? `<label class="full" style="margin-top:12px">If sending back, what needs changing?<textarea id="t-feedback" rows="2"></textarea></label>` : ""}
    <div class="row wrap" style="margin-top:14px">${actions}${delBtn("translations", t.id, "job")}${team && canW() ? `<button class="btn ghost" data-tedit="${esc(t.id)}">Edit details</button>${t.translator && tOpen(t) ? `<button class="btn ghost" data-tping="${esc(t.id)}">Email ${esc(t.translator)}</button>` : ""}` : ""}</div>
    ${
      (t.log || []).length
        ? `<h3 class="subsec">History</h3><div class="feed">${t.log
            .slice()
            .reverse()
            .map(
              l =>
                `<div class="ev"><span class="who">${esc(initials(l.by || "?"))}</span><div><div class="small">${esc(l.text)}</div><div class="muted small">${esc([l.by, l.at && ago(l.at)].filter(Boolean).join(" · "))}</div></div></div>`
            )
            .join("")}</div>`
        : ""
    }`
    );
  }
  const tLog = (t, text) => [...(t.log || []), { text, by: S.me.name, at: new Date().toISOString() }].slice(-40);
  function newTJob(preset = {}) {
    const fields = [
      { k: "code", label: "Material", type: "matpick", full: true },
      { k: "title", label: "Job title (optional)", full: true },
      { k: "from", label: "From", type: "select", opts: C.translationLanguages || [] },
      { k: "to", label: "Into", type: "select", opts: C.translationLanguages || [], req: true },
      { k: "translator", label: "Translator", type: "select", opts: translatorNames() },
      { k: "due", label: "Due", type: "date" },
      { k: "words", label: "Word count", type: "number" },
      { k: "sheet", label: "Translation spreadsheet: paste a link", type: "url", full: true },
      { k: "source", label: "Original file: paste a link (or leave blank to use the material's PDF)", type: "url", full: true },
      { k: "notes", label: "Notes for the translator", type: "textarea" },
    ];
    const upl = (n, label, acc, cur) =>
      `<label class="full upl">${label}<input type="file" data-upl="${n}" accept="${acc}">${cur ? `<span class="muted small">Current: ${esc(cur)}</span>` : ""}</label>`;
    openDrawer(
      preset.id ? "Edit translation job" : "New translation job",
      formHtml(fields, { from: "English", ...preset }) +
        `<div class="form" style="margin-top:10px">${upl("sheet", "…or upload the translation spreadsheet", ".xlsx,.xls,.csv,.ods,.docx,.doc", preset.sheetName)}${upl("source", "…or upload the original file", ".pdf,.docx,.doc,.indd,.idml,.xlsx", preset.sourceName)}</div>` +
        `<div class="row" style="margin-top:14px"><button class="btn primary" id="t-save">Create job</button></div>`,
      body => {
        body.querySelector("#t-save").onclick = async () => {
          const form = body.querySelector("#rec-form");
          if (!form.reportValidity()) return;
          const v = readForm(form, fields);
          v.code = codesIn(v.code)[0] || v.code;
          if (!(await tUploads(body, v))) return;
          const doc = {
            ...v,
            status: "To translate",
            requestedBy: S.me.name,
            nextUp: v.translator || "",
            log: [{ text: "Job created" + (v.translator ? " for " + v.translator : ""), by: S.me.name, at: new Date().toISOString() }],
          };
          await guard(
            S.save("translations", doc, "Translation: " + (v.title || matName(v.code) || v.code) + " → " + v.to),
            "Translation job created"
          );
          const made = (D.translations || [])
            .filter(x => x.requestedBy === S.me.name && x.to === v.to && x.code === v.code)
            .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""))[0];
          if (v.translator) pingTranslator({ ...doc, id: made ? made.id : "" }, "assigned");
          else closeDrawer();
        };
      }
    );
  }
  /* Upload any chosen spreadsheet or original file and put its link on the job */
  async function tUploads(root, v) {
    for (const inp of root.querySelectorAll("[data-upl]")) {
      const file = inp.files[0];
      if (!file) continue;
      try {
        const assets = window.claude && (await window.claude.use("assets"));
        if (!assets) {
          toast("Uploading isn't available here; paste a link instead");
          return false;
        }
        toast("Uploading " + file.name + "…");
        const r = await assets.upload(file);
        v[inp.dataset.upl] = r.url;
        v[inp.dataset.upl + "Name"] = file.name;
      } catch (err) {
        toast("Upload failed: " + (err.message || "try again"));
        return false;
      }
    }
    return true;
  }
  /* Email the translator: opens a ready-written email (sent automatically once the hub runs on Railway) */
  const tEmailOf = name => ((C.translators || []).find(t => t.name === name) || {}).email || "";
  function pingTranslator(t, why) {
    const to = tEmailOf(t.translator);
    if (!t.translator) return;
    const what = t.title || matName(t.code) || t.code || "translation";
    const subj = {
      assigned: `New translation for you: ${what} → ${t.to}`,
      changes: `Changes needed: ${what} → ${t.to}`,
      reminder: `Reminder: ${what} → ${t.to}${t.due ? " is due " + fmtDateY(t.due) : ""}`,
    }[why];
    const body = [
      `Hi ${t.translator},`,
      "",
      why === "assigned"
        ? `There's a new translation job for you in the Design & Marketing Hub: ${what}, ${t.from || "English"} into ${t.to}.`
        : why === "changes"
          ? `Thanks for ${what}. A few changes are needed before we can approve it:`
          : `Just a reminder about ${what} (${t.from || "English"} into ${t.to}).`,
      why === "changes" && t.feedback ? "\n" + t.feedback + "\n" : "",
      t.due ? `Due: ${fmtDateY(t.due)}` : "",
      t.words ? `Words: ${t.words}` : "",
      t.notes && why === "assigned" ? `Notes: ${t.notes}` : "",
      "",
      `Open your translations: ${location.href.split("#")[0]}#translator`,
      "",
      "Thank you,",
      S.me.name,
    ]
      .filter(x => x !== "")
      .join("\n");
    const mail = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(body)}`;
    openDrawer(
      "Email " + t.translator,
      `<div class="card tint"><h3>${esc(subj)}</h3><p class="small">${to ? `Your email will open with a message to ${esc(to)}, ready to send.` : `There's no email address for ${esc(t.translator)} yet. Add it in the translators list and it will fill in automatically.`}</p><a class="btn primary" href="${esc(mail)}" target="_blank" rel="noopener">Email ${esc(t.translator)}</a> <button class="btn ghost" data-tjob="${esc(t.id || "")}">Back to the job</button></div>`
    );
  }
  function editTJob(id) {
    const t = (D.translations || []).find(x => x.id === id);
    if (!t) return;
    newTJob(t);
    setTimeout(() => {
      const b = $("#t-save");
      if (!b) return;
      b.textContent = "Save changes";
      b.onclick = async () => {
        const form = $("#rec-form");
        const v = readForm(
          form,
          [...form.elements].filter(x => x.name && x.type !== "file").map(x => ({ k: x.name }))
        );
        v.code = codesIn(v.code)[0] || v.code;
        if (!(await tUploads($("#drawer-body"), v))) return;
        await guard(
          S.save("translations", {
            id,
            ...v,
            nextUp: t.status === "Ready for check" ? t.requestedBy : v.translator,
            log: tLog(t, "Details changed"),
          }),
          "Saved"
        );
        if (v.translator && v.translator !== t.translator) pingTranslator({ ...t, ...v, id }, "assigned");
        else closeDrawer();
      };
    }, 0);
  }
  async function setTStatus(id, st) {
    const t = (D.translations || []).find(x => x.id === id);
    if (!t) return;
    const fb = ($("#t-feedback") || {}).value || "";
    const next =
      st === "Ready for check"
        ? t.requestedBy || ""
        : st === "Changes needed"
          ? t.translator
          : st === "Approved"
            ? t.requestedBy || ""
            : st === "Done"
              ? ""
              : t.nextUp || "";
    const doc = {
      id,
      status: st,
      nextUp: next,
      passedBy: S.me.name,
      passedAt: new Date().toISOString(),
      log: tLog(t, st + (st === "Changes needed" && fb ? ": " + fb : "")),
    };
    if (st === "Changes needed") doc.feedback = fb;
    if (st === "Approved") doc.feedback = "";
    await guard(S.save("translations", doc, `Translation ${st.toLowerCase()}: ${t.title || matName(t.code) || t.code} → ${t.to}`), st);
    if (st === "Changes needed") {
      pingTranslator({ ...t, ...doc }, "changes");
      return;
    }
    if (st === "Ready for check" && C.translationEmail) {
      const mail = `mailto:${encodeURIComponent(C.translationEmail)}?subject=${encodeURIComponent("Translation ready: " + (t.title || matName(t.code) || t.code) + " → " + t.to)}&body=${encodeURIComponent("Ready for checking in the hub.\n\n" + (t.result || ""))}`;
      openDrawer(
        "Sent for checking",
        `<div class="card tint"><h3>The studio can see it's ready</h3><p class="small">You can also email ${esc(C.translationEmail)}:</p><a class="btn primary" href="${esc(mail)}" target="_blank" rel="noopener">Email the studio</a></div>`
      );
      return;
    }
    openTJob(id);
  }

  /* ── Translation workspace: original and translation side by side, line by line. Works online, or offline via a spreadsheet ── */
  const loadLib = (src, glob) =>
    window[glob]
      ? Promise.resolve(window[glob])
      : new Promise((ok, no) => {
          const sc = document.createElement("script");
          sc.src = src;
          sc.onload = () => ok(window[glob]);
          sc.onerror = () => no(new Error("Couldn't load " + src));
          document.head.appendChild(sc);
        });
  const segId = i => "L" + String(i + 1).padStart(3, "0");
  function splitText(txt) {
    return String(txt || "")
      .replace(/\r/g, "")
      .split(/\n\s*\n|\n(?=[•\-–·▪●]\s)|\n(?=[A-ZÄÖÜÆØÅ0-9][^\n]{0,60}\n)/)
      .map(x =>
        x
          .replace(/\s*\n\s*/g, " ")
          .replace(/^[•\-–·▪●]\s*/, "• ")
          .trim()
      )
      .filter(x => x.length > 1);
  }
  async function pdfText(url) {
    const lib = await loadLib("vendor/pdf.min.js", "pdfjsLib");
    lib.GlobalWorkerOptions.workerSrc = "vendor/pdf.worker.min.js";
    const pdf = await lib.getDocument(url).promise;
    const blocks = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      const tc = await (await pdf.getPage(p)).getTextContent();
      let line = "",
        lastY = null,
        lines = [];
      for (const it of tc.items) {
        const y = Math.round(it.transform[5]);
        if (lastY !== null && Math.abs(y - lastY) > 2) {
          lines.push({ t: line, y: lastY });
          line = "";
        }
        line += (line && !line.endsWith(" ") && !it.str.startsWith(" ") ? " " : "") + it.str;
        lastY = y;
      }
      if (line) lines.push({ t: line, y: lastY });
      let cur = "",
        prevY = null;
      for (const l of lines) {
        const gap = prevY === null ? 0 : Math.abs(prevY - l.y);
        if (cur && (gap > 18 || /^[•\-–·▪●]/.test(l.t.trim()))) {
          blocks.push(cur);
          cur = "";
        }
        cur += (cur ? " " : "") + l.t.trim();
        prevY = l.y;
      }
      if (cur) blocks.push(cur);
    }
    return blocks.map(b => b.replace(/\s+/g, " ").trim()).filter(b => b.length > 1 && !/^\d{1,3}$/.test(b));
  }
  const memory = (to, src) => {
    if (!src) return null;
    const k = src.trim().toLowerCase();
    for (const t of D.translations || []) {
      if (t.to !== to || !["Approved", "Laid out", "Done"].includes(t.status)) continue;
      const hit = (t.segments || []).find(s => s.tr && s.src.trim().toLowerCase() === k);
      if (hit) return { tr: hit.tr, from: t.title || matName(t.code) || t.code };
    }
    return null;
  };
  const glossaryFor = lang => (D.glossary || []).filter(g => g.lang === lang);
  const tProgress = t => {
    const sg = t.segments || [];
    return { n: sg.length, done: sg.filter(s => (s.tr || "").trim()).length, ok: sg.filter(s => s.ok).length };
  };
  V.tws = () => {
    const t = (D.translations || []).find(x => x.id === state.tId);
    if (!t) return `<div class="empty">This translation job wasn't found. <a href="#translations">Back to translations</a></div>`;
    const team = ["team", "admin"].includes(role()),
      sg = t.segments || [],
      pr = tProgress(t),
      gl = glossaryFor(t.to);
    const canEdit = (canW() && !["Approved", "Laid out", "Done"].includes(t.status)) || team;
    const glHit = src => gl.filter(g => g.term && src.toLowerCase().includes(g.term.toLowerCase()));
    const row = (s, i) => {
      const mem = !s.tr && memory(t.to, s.src),
        gh = glHit(s.src);
      return `<tr data-seg="${esc(s.id)}" class="${s.ok ? "seg-ok" : ""}"><td class="num muted small">${i + 1}</td><td class="seg-src">${esc(s.src)}${gh.length ? `<div class="gl">${gh.map(g => `<span class="chip" title="Glossary">${esc(g.term)} → <b>${esc(g.tr)}</b></span>`).join("")}</div>` : ""}</td>
      <td><textarea class="seg-tr" data-segtr="${esc(s.id)}" rows="${Math.max(2, Math.ceil(s.src.length / 60))}"${canEdit ? "" : " readonly"} placeholder="${esc(t.to || "Translation")}…">${esc(s.tr || "")}</textarea>${mem ? `<button type="button" class="btn ghost small" data-segmem="${esc(s.id)}" title="From ${esc(mem.from)}">Use earlier translation: ${esc(mem.tr.slice(0, 70))}${mem.tr.length > 70 ? "…" : ""}</button>` : ""}</td>
      <td class="seg-chk">${team ? `<label class="small"><input type="checkbox" data-segok="${esc(s.id)}"${s.ok ? " checked" : ""}> OK</label>` : s.ok ? `<span class="chip good">OK</span>` : ""}<input type="text" class="seg-note" data-segnote="${esc(s.id)}" value="${esc(s.note || "")}" placeholder="Comment" aria-label="Comment"></td></tr>`;
    };
    return `<div class="spread">${title(t.title || matName(t.code) || "Translation", "", esc([t.code, [t.from || "English", t.to].filter(Boolean).join(" → "), t.translator, t.due && "due " + fmtDateY(t.due), t.status].filter(Boolean).join(" · ")))}<div class="row"><a class="btn ghost" href="#${team ? "translations" : "translator"}">Back</a><button class="btn ghost" data-tjob="${esc(t.id)}">Job details</button></div></div>
    <div class="stats" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr))"><span class="stat"><span class="drop">${pr.n ? Math.round((pr.done / pr.n) * 100) : 0}%</span><span><b>${pr.done} of ${pr.n}</b>lines translated</span></span><span class="stat"><span class="drop t60">${pr.ok}</span><span><b>Checked</b>marked OK</span></span><span class="stat"><span class="drop t25">${gl.length}</span><span><b>Glossary</b>${esc(t.to || "")} terms</span></span></div>
    <div class="row wrap tws-bar">
      ${sg.length ? `<button class="btn primary" data-twsx="xlsx">Download spreadsheet to work offline</button><label class="btn">Upload the finished spreadsheet<input type="file" accept=".xlsx,.xls,.csv,.ods" data-twsup hidden></label><button class="btn ghost" data-twsx="copy">Copy all translations</button><button class="btn ghost" data-twsx="docx">Download as Word</button>` : ""}
      ${team && canW() ? `<details class="dl-edit" style="width:100%"><summary>${sg.length ? "Replace the original text" : "Add the original text"}</summary><div class="row wrap" style="margin:10px 0">${safeUrl(t.source || filesFor(t.code).web) ? `<button class="btn" data-twsx="pdf">Take the text from the PDF</button>` : ""}<label class="btn">Import a spreadsheet<input type="file" accept=".xlsx,.xls,.csv,.ods" data-twsimport hidden></label></div><textarea id="tws-paste" rows="6" placeholder="…or paste the English text here. A blank line starts a new line in the table."></textarea><div class="row" style="margin-top:8px"><button class="btn" data-twsx="paste">Use this text</button></div></details>` : ""}
    </div>
    ${
      sg.length
        ? `<div class="table-wrap"><table class="tws"><thead><tr><th>#</th><th>${esc(t.from || "English")}</th><th>${esc(t.to || "Translation")}</th><th>Check</th></tr></thead><tbody>${sg.map(row).join("")}</tbody></table></div>
      ${!team && ["To translate", "In translation", "Changes needed"].includes(t.status || "To translate") ? `<div class="row" style="margin-top:16px"><button class="btn primary" data-tset="${esc(t.id)}|Ready for check">Send for checking</button><span class="muted small">${pr.n - pr.done ? `${pr.n - pr.done} lines still empty` : "All lines translated"}</span></div>` : ""}`
        : `<div class="empty">${team ? "Add the original text above: take it from the PDF, import a spreadsheet, or paste it." : "The studio hasn't added the text yet. You'll get an email when it's ready."}</div>`
    }
    ${
      team
        ? `<h2 style="margin-top:28px">${esc(t.to || "")} glossary</h2><p class="small muted">Approved terms. They're highlighted on every line that uses them, in every ${esc(t.to || "")} job.</p>
      <div class="tags">${gl.map(g => `<i>${esc(g.term)} → <b>${esc(g.tr)}</b> ${isHubAdmin() ? `<button class="x" data-gldel="${esc(g.id)}" aria-label="Remove">×</button>` : ""}</i>`).join("") || `<span class="muted small">No terms yet.</span>`}</div>
      ${canW() ? `<form class="kitform" data-gladd="${esc(t.to || "")}" style="margin-top:10px"><input name="term" placeholder="English term" required><input name="tr" placeholder="${esc(t.to || "Translation")}" required><button class="btn">Add term</button></form>` : ""}`
        : gl.length
          ? `<h2 style="margin-top:28px">Glossary</h2><div class="tags">${gl.map(g => `<i>${esc(g.term)} → <b>${esc(g.tr)}</b></i>`).join("")}</div>`
          : ""
    }`;
  };
  function openTws(id) {
    state.tId = id;
    location.hash = "tws";
    render();
  }
  let segTimer = {};
  async function saveSeg(id, patch) {
    const t = (D.translations || []).find(x => x.id === state.tId);
    if (!t) return;
    const segments = (t.segments || []).map(s => (s.id === id ? { ...s, ...patch } : s));
    const doc = { id: t.id, segments };
    if ((t.status || "To translate") === "To translate" && patch.tr && !["team", "admin"].includes(role())) doc.status = "In translation";
    try {
      await S.quiet("translations", doc);
    } catch (e) {
      toast("Couldn't save: " + (e.message || "try again"));
    }
  }
  async function setSegments(t, lines, label) {
    const old = Object.fromEntries((t.segments || []).map(s => [s.src.trim().toLowerCase(), s]));
    const segments = lines.map((src, i) => {
      const o = old[src.trim().toLowerCase()];
      return { id: segId(i), src, tr: o ? o.tr || "" : "", ok: o ? !!o.ok : false, note: o ? o.note || "" : "" };
    });
    await guard(
      S.save("translations", { id: t.id, segments, log: tLog(t, label + ` (${segments.length} lines)`) }),
      `${segments.length} lines added`
    );
    render();
  }
  async function readSheet(file) {
    const X = await loadLib("vendor/xlsx.min.js", "XLSX");
    const wb = X.read(await file.arrayBuffer(), { type: "array" });
    return X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: "" });
  }
  async function twsAction(kind) {
    const t = (D.translations || []).find(x => x.id === state.tId);
    if (!t) return;
    const sg = t.segments || [];
    const what = (t.title || matName(t.code) || t.code || "translation").replace(/[\\/:*?"<>|]/g, "");
    const langCode = LANG_CODE[t.to] || (t.to || "XX").slice(0, 2).toUpperCase();
    if (kind === "paste") {
      const v = ($("#tws-paste") || {}).value || "";
      const lines = splitText(v);
      if (!lines.length) {
        toast("Paste some text first");
        return;
      }
      return setSegments(t, lines, "Original text pasted");
    }
    if (kind === "pdf") {
      const url = safeUrl(t.source || filesFor(t.code).web);
      if (!url) return;
      toast("Reading the PDF…");
      try {
        const lines = await pdfText(url);
        if (!lines.length) {
          toast("No text found in that PDF (it may be outlined). Paste the text instead.");
          return;
        }
        return setSegments(t, lines, "Original text taken from the PDF");
      } catch (e) {
        toast("Couldn't read the PDF: " + (e.message || "try pasting the text"));
        return;
      }
    }
    if (kind === "copy") {
      const txt = sg.map(s => s.tr || "").join("\n\n");
      try {
        await navigator.clipboard.writeText(txt);
        toast("Translations copied, in order");
      } catch (e) {
        toast("Copy was blocked by the browser");
      }
      return;
    }
    if (kind === "xlsx") {
      const X = await loadLib("vendor/xlsx.min.js", "XLSX");
      const rows = [
        ["Line", t.from || "English", t.to || "Translation", "Comment"],
        ...sg.map(s => [s.id, s.src, s.tr || "", s.note || ""]),
      ];
      const ws = X.utils.aoa_to_sheet(rows);
      ws["!cols"] = [{ wch: 7 }, { wch: 60 }, { wch: 60 }, { wch: 30 }];
      const info = X.utils.aoa_to_sheet([
        ["Job", t.title || matName(t.code) || ""],
        ["Code", t.code || ""],
        ["Into", t.to || ""],
        ["Due", t.due || ""],
        [""],
        [
          "How to use",
          `Type your translation in column C, next to each line. Don't change column A (Line) or the order of rows. When you're done, upload this file on the job in the hub.`,
        ],
        ["Hub job", t.id],
      ]);
      info["!cols"] = [{ wch: 12 }, { wch: 90 }];
      const wb = X.utils.book_new();
      X.utils.book_append_sheet(wb, ws, "Translation");
      X.utils.book_append_sheet(wb, info, "About this job");
      X.writeFile(wb, `${t.code ? t.code + "_" : ""}${what}_${langCode}_translation.xlsx`);
      return;
    }
    if (kind === "docx") {
      const html = `<html><head><meta charset="utf-8"></head><body><h1>${esc(t.title || matName(t.code) || "")}</h1><p>${esc([t.code, t.to].filter(Boolean).join(" · "))}</p>${sg.map(s => `<p>${esc(s.tr || "")}</p>`).join("")}</body></html>`;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob(["﻿" + html], { type: "application/msword" }));
      a.download = `${t.code ? t.code + "_" : ""}${what}_${langCode}.doc`;
      a.click();
      return;
    }
  }
  async function twsUpload(file, importOriginal) {
    const t = (D.translations || []).find(x => x.id === state.tId);
    if (!t) return;
    let rows;
    try {
      rows = await readSheet(file);
    } catch (e) {
      toast("Couldn't read that file: " + (e.message || "try saving it as .xlsx"));
      return;
    }
    const body = rows.filter(r => r.some(c => String(c).trim()));
    const head = body[0] || [],
      hasHead = String(head[0]).toLowerCase() === "line" || /english|original|source/i.test(String(head[1] || head[0]));
    const data = hasHead ? body.slice(1) : body;
    if (importOriginal) {
      // import a spreadsheet as the original (and any existing translation): columns original, translation | or Line, original, translation
      const idCol = /^L\d+$/i.test(String((data[0] || [])[0]).trim()) ? 1 : 0;
      const segments = data
        .map((r, i) => ({
          id: segId(i),
          src: String(r[idCol] || "").trim(),
          tr: String(r[idCol + 1] || "").trim(),
          ok: false,
          note: String(r[idCol + 2] || "").trim(),
        }))
        .filter(s => s.src);
      await guard(
        S.save("translations", { id: t.id, segments, log: tLog(t, `Imported ${file.name} (${segments.length} lines)`) }),
        `${segments.length} lines imported`
      );
      render();
      return;
    }
    const byId = {};
    data.forEach(r => {
      const id = String(r[0] || "").trim();
      if (/^L\d+$/i.test(id)) byId[id.toUpperCase()] = r;
    });
    let n = 0,
      missing = 0;
    const segments = (t.segments || []).map(s => {
      const r = byId[s.id];
      if (!r) {
        missing++;
        return s;
      }
      const tr = String(r[2] || "").trim(),
        note = String(r[3] || "").trim();
      if (tr !== (s.tr || "") || note !== (s.note || "")) n++;
      return { ...s, tr, note };
    });
    if (!Object.keys(byId).length) {
      toast("That spreadsheet doesn't have the Line column. Download it from the hub first, then fill it in.");
      return;
    }
    const doc = { id: t.id, segments, log: tLog(t, `Uploaded ${file.name}: ${n} line${n === 1 ? "" : "s"} updated`) };
    if ((t.status || "To translate") === "To translate" && !["team", "admin"].includes(role())) doc.status = "In translation";
    await guard(
      S.save("translations", doc),
      `${n} line${n === 1 ? "" : "s"} updated from ${file.name}${missing ? ` · ${missing} not in the file` : ""}`
    );
    render();
  }

  /* ── Test kit instructions: for everyone (team, portals and practitioners) ── */
  let TI = null;
  function loadTI() {
    if (!TI) {
      TI = [];
      fetch("data/testinstructions.json")
        .then(r => (r.ok ? r.json() : []))
        .then(x => {
          TI = x;
          render();
        })
        .catch(() => {});
    }
    return TI;
  }
  function tiAll() {
    const list = (loadTI() || []).map(x => ({ ...x }));
    for (const d of D.testdocs || []) {
      let e = list.find(x => x.test === d.test && x.lang === d.lang);
      if (!e) {
        e = { test: d.test, lang: d.lang };
        list.push(e);
      }
      if (d.web) e.web = { url: d.web, name: d.webName || "" };
      if (d.print) e.print = { url: d.print, name: d.printName || "" };
      e.doc = d.id;
      e.updated = d.updatedAt;
    }
    return list.filter(x => !(D.testdocs || []).some(d => d.hidden && d.test === x.test && d.lang === x.lang));
  }
  V.instructions = () => {
    const q = (state.tiQ || "").toLowerCase(),
      L = state.tiLang || "";
    const all = tiAll(),
      langs = [...new Set(all.map(x => x.lang))].sort((a, b) => (a !== "English") - (b !== "English") || a.localeCompare(b));
    const tests = {};
    all
      .filter(x => (!q || x.test.toLowerCase().includes(q)) && (!L || x.lang === L))
      .forEach(x => (tests[x.test] = tests[x.test] || []).push(x));
    const names = Object.keys(tests).sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" }));
    const team = ["team", "admin"].includes(role()) && canW();
    const kb = n => (n ? (n > 1e6 ? (n / 1e6).toFixed(1) + " MB" : Math.round(n / 1e3) + " KB") : "");
    return `<div class="spread">${title("Test kit", "instructions", "How to collect each sample, step by step. Open the online version to read on screen or send to a patient, or download the print version.")}${team ? `<button class="btn primary" data-tiadd>Add or update instructions</button>` : ""}</div>
    <div class="row" style="margin:0 0 16px"><input id="ti-q" type="search" placeholder="Find a test… e.g. DUTCH, GI-MAP" value="${esc(state.tiQ || "")}" style="max-width:320px"><select id="ti-lang" aria-label="Language" style="width:auto"><option value="">All languages</option>${opts(langs, L)}</select><span class="muted small">${pl(names.length, "test")}</span></div>
    ${
      names.length
        ? `<div class="table-wrap"><table class="ti-table"><thead><tr><th>Test</th><th>Language</th><th>Online version</th><th>Print version</th>${team && isHubAdmin() ? "<th></th>" : ""}</tr></thead><tbody>
      ${names
        .map(n =>
          tests[n]
            .map(
              (x, i) => `<tr${i === 0 ? ' class="ti-first"' : ""}><td>${i === 0 ? `<b>${esc(n)}</b>` : ""}</td><td>${esc(x.lang)}</td>
        <td>${x.web ? `<a href="${esc(safeUrl(x.web.url))}" target="_blank" rel="noopener">Open</a>` : `<span class="muted">—</span>`}</td>
        <td>${x.print ? `<a href="${esc(safeUrl(x.print.url))}" target="_blank" rel="noopener" download>Download${x.print.size ? ` <span class="muted small">${kb(x.print.size)}</span>` : ""}</a>` : `<span class="muted">—</span>`}</td>
        ${team && isHubAdmin() ? `<td><button class="btn ghost small danger" data-tihide="${esc(x.test)}|${esc(x.lang)}">Remove</button></td>` : ""}</tr>`
            )
            .join("")
        )
        .join("")}
      </tbody></table></div>`
        : `<div class="empty">${TI && TI.length ? "No instructions match." : "Loading instructions…"}</div>`
    }
    <p class="small muted" style="margin-top:16px">Can't find a test or language? Ask the studio: ${esc(C.requestEmail || "")}.</p>`;
  };
  function openTIAdd() {
    const tests = [...new Set(tiAll().map(x => x.test))].sort();
    const fields = [
      { k: "test", label: "Test", type: "combo", opts: tests, req: true, full: true },
      { k: "lang", label: "Language", type: "select", opts: C.translationLanguages || ["English"], req: true },
    ];
    openDrawer(
      "Add or update test instructions",
      formHtml(fields, { lang: "English" }) +
        `<div class="form" style="margin-top:10px"><label class="full upl">Online version (web PDF)<input type="file" data-upl="web" accept="application/pdf"></label><label class="full upl">Print version (INP PDF)<input type="file" data-upl="print" accept="application/pdf"></label></div><p class="small muted">Uploading a new file replaces the current one for that test and language.</p><div class="row" style="margin-top:14px"><button class="btn primary" id="ti-save">Save</button></div>`,
      body => {
        body.querySelector("#ti-save").onclick = async () => {
          const form = body.querySelector("#rec-form");
          if (!form.reportValidity()) return;
          const v = readForm(form, fields);
          if (![...body.querySelectorAll("[data-upl]")].some(i => i.files[0])) {
            toast("Choose at least one PDF");
            return;
          }
          if (!(await tUploads(body, v))) return;
          const id = "ti_" + (v.test + "_" + v.lang).toLowerCase().replace(/[^a-z0-9]+/g, "_");
          const cur = (D.testdocs || []).find(d => d.id === id) || {};
          await guard(
            S.save("testdocs", { ...cur, id, ...v, hidden: false }, "Test instructions: " + v.test + " (" + v.lang + ")"),
            "Instructions saved"
          );
          closeDrawer();
        };
      }
    );
  }

  V.warehouse = () => {
    const list = toPack().sort((a, b) => ((a.neededBy || "9") > (b.neededBy || "9") ? 1 : -1));
    return `<div class="hero"><div><h1>Packing <b>and dispatch</b></h1><p>Event kits to pack and send. Mark a kit packed or dispatched and the studio sees it straight away.</p><p><a class="btn" href="#materials">Materials and stock</a> <a class="btn" href="#audit">Do a stock take</a></p></div><div class="ring"></div></div>
  <div class="grid g2">
    <section><h2>To pack</h2><div class="list">${
      list
        .map(
          r => `<div class="item" style="cursor:default"><span class="who">${esc(initials(r.region || "EV"))}</span>
      <div><div class="t">${esc(r.event || r.title)}</div><div class="s">${esc([r.title !== r.event && r.title, r.qty && r.qty + " pcs", r.neededBy && "needed " + fmtDate(r.neededBy)].filter(Boolean).join(" · "))}</div>${r.details ? `<div class="s">${esc(r.details)}</div>` : ""}</div>
      <div class="row">${r.pack === "Packed" ? `<span class="chip good">Packed</span><button class="btn" data-pack="${esc(r.id)}:Dispatched">Dispatched</button>` : `<button class="btn" data-pack="${esc(r.id)}:Packed">Packed</button>`}</div></div>`
        )
        .join("") || `<div class="empty">Nothing waiting to be packed.</div>`
    }</div>
</section>
    <section><h2>Event kits</h2>${
      D.events.filter(e => isUpcoming(e) && (e.kit || []).length).length
        ? `<div class="ev-list">${D.events
            .filter(e => isUpcoming(e) && (e.kit || []).length)
            .sort((a, b) => (a.shipBy || a.start || "9").localeCompare(b.shipBy || b.start || "9"))
            .map(eventCard)
            .join("")}</div>`
        : `<div class="empty">No kits to pack yet. Kits appear here as the studio builds them under Events.</div>`
    }</section>
  </div>
  <div class="grid g2" style="margin-top:36px">
    <a class="tool" href="#materials"><span class="shape">${ICON.doc}</span><h3>Materials catalogue and stock levels</h3><p>Every material with its picture, how many we have and where it's kept. Filter to low stock or items not counted yet.</p><span class="go">Open →</span></a>
    <a class="tool" href="#audit"><span class="shape">${ICON.doc}</span><h3>Stock take</h3><p>Count the shelves, note anything damaged, and the hub shows the differences before it updates the stock levels.</p><span class="go">Start or carry on →</span></a>
  </div>`;
  };

  /* Practitioner (customer) page */
  let publicCache = null;
  V.customers = () => {
    const team = ["team", "admin"].includes(role());
    const items = S.mode === "api" && S.needLogin ? publicCache || [] : D.resources.filter(r => team || r.public);
    if (S.mode === "api" && S.needLogin && !publicCache)
      S.publicResources().then(r => {
        publicCache = r;
        render();
      });
    return `<div class="hero"><div><h1>Resources <b>for practitioners</b></h1><p>Brochures, cheat sheets, order forms and webinars from Nordic Laboratories and dnalife.</p></div><div class="ring"></div></div>
    ${team && canW() ? `<div class="spread"><span class="muted small">Team view: hidden items are marked. Only ticked items show to practitioners.</span><button class="btn primary" data-new="resources">Add resource</button></div>` : ""}
    ${practitionerMaterials()}
    ${items.length ? `<h2 style="margin-top:36px">More resources</h2>` : ""}
    <div class="grid g3">${
      items
        .filter(r => match(r, "title", "summary"))
        .map(r => {
          const u = safeUrl(r.url);
          return `<div class="tool"${team ? ` data-open="resources:${esc(r.id)}" style="cursor:pointer"` : ""}><span class="shape">${ICON.doc}</span><h3>${esc(r.title)}</h3><p>${esc(r.summary)}</p>
        <div class="chips">${r.kind ? `<span class="chip blue">${esc(r.kind)}</span>` : ""}${r.brand ? `<span class="chip">${esc(r.brand)}</span>` : ""}${team && !r.public ? `<span class="chip warn">Hidden</span>` : ""}</div>
        ${u ? `<a class="go" href="${esc(u)}" target="_blank" rel="noopener">Open →</a>` : ""}</div>`;
        })
        .join("") || ""
    }</div>`;
  };

  /* People (Railway admin only) */
  const roleOpts = cur =>
    ["design", "marketing", "sales", "warehouse", "translator", "admin"]
      .filter(r => r !== "admin" || S.me.owner || cur === "admin")
      .map(r => `<option value="${r}"${r === cur ? " selected" : ""}>${esc(ROLE_LABEL[r])}</option>`)
      .join("");
  let people = null;
  V.people = () => {
    if (!people)
      fetch("/api/users", { credentials: "same-origin" })
        .then(r => r.json())
        .then(r => {
          people = r.users || [];
          render();
        })
        .catch(() => {
          people = [];
          render();
        });
    return (
      title(
        "People",
        "and passwords",
        "Who can sign in, and what they see. Design and Marketing see everything. Practitioner Support and Translators see events, the materials catalogue, resources (not links) and translations. Warehouse sees the materials catalogue with stock, stock takes and packing. Practitioners need no login."
      ) +
      `<div class="grid g2"><section><div class="list">${
        (people || [])
          .map(
            u => `<div class="item" style="cursor:default"><span class="who">${esc(initials(u.name))}</span><div><div class="t">${esc(u.name)}</div><div class="s">${esc(u.email)} · ${esc(ROLE_LABEL[u.role] || u.role)}${u.active === false ? " · disabled" : ""}${u.pending ? ` · <span class="chip warn">hasn't set a password yet</span>` : ""}</div></div>
      <button class="btn" data-user="${esc(u.id)}">Edit</button></div>`
          )
          .join("") || `<p class="muted">Loading…</p>`
      }</div></section>
      <section class="card tint"><h2>Add someone</h2><form class="form" id="user-form">
        <label class="full">Name<input name="name" type="text" required></label><label class="full">Email<input name="email" type="email" required></label>
        <label>Team<select name="role">${roleOpts("design")}</select></label><label>Password <small class="muted">(optional)</small><input name="password" type="text" minlength="10" placeholder="Leave blank: they choose their own"></label>
        <div class="full"><button class="btn primary">Add person</button></div></form></section></div>`
    );
  };

  /* ── CSV / spreadsheet paste import ──────────────── */
  function parseRows(text) {
    const sep = text.includes("\t") ? "\t" : ",";
    const rows = [];
    let row = [],
      cur = "",
      q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"' && text[i + 1] === '"') {
          cur += '"';
          i++;
        } else if (c === '"') q = false;
        else cur += c;
      } else if (c === '"') q = true;
      else if (c === sep) {
        row.push(cur);
        cur = "";
      } else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(cur);
        rows.push(row);
        row = [];
        cur = "";
      } else cur += c;
    }
    if (cur || row.length) {
      row.push(cur);
      rows.push(row);
    }
    return rows.filter(r => r.some(x => x.trim()));
  }
  function openImport(col) {
    const fields = F[col].filter(f => f.type !== "check" && f.k !== "stockId");
    openDrawer(
      col === "print" ? "Import print log" : "Import stock",
      `<p class="small muted">Copy the rows from your spreadsheet, header row included, and paste them here.</p>
    <textarea id="imp-text" style="min-height:160px" aria-label="Pasted rows"></textarea><button class="btn" id="imp-read">Read rows</button><div id="imp-map"></div>`,
      body => {
        body.querySelector("#imp-read").onclick = () => {
          const rows = parseRows(body.querySelector("#imp-text").value);
          if (rows.length < 2) {
            toast("Paste a header row and at least one row");
            return;
          }
          const head = rows[0].map(h => h.trim());
          const guess = f =>
            head.findIndex(h => h.toLowerCase().includes(f.label.toLowerCase().split(/[ (/]/)[0]) || h.toLowerCase() === f.k.toLowerCase());
          body.querySelector("#imp-map").innerHTML =
            `<h3>Match columns (${rows.length - 1} rows)</h3><div class="form">${fields.map(f => `<label>${esc(f.label)}<select data-map="${f.k}"><option value="-1">—</option>${head.map((h, i) => `<option value="${i}"${guess(f) === i ? " selected" : ""}>${esc(h)}</option>`).join("")}</select></label>`).join("")}</div>
        <button class="btn primary" id="imp-go" style="margin-top:14px">Import ${rows.length - 1} rows</button>`;
          body.querySelector("#imp-go").onclick = async () => {
            const map = {};
            body.querySelectorAll("[data-map]").forEach(s => {
              if (s.value !== "-1") map[s.dataset.map] = Number(s.value);
            });
            const docs = rows
              .slice(1)
              .map(r => {
                const o = {};
                for (const [k, i] of Object.entries(map)) {
                  const f = fields.find(x => x.k === k);
                  let v = (r[i] || "").trim();
                  if (f.type === "number") v = v === "" ? "" : Number(v.replace(/[£,\s]/g, "")) || 0;
                  o[k] = v;
                }
                return o;
              })
              .filter(o => o.item);
            if (col === "print")
              docs.forEach(d => {
                if (!C.printStatuses.includes(d.status)) d.status = d.delivered ? "Delivered" : "To print";
              });
            const b = body.querySelector("#imp-go");
            b.disabled = true;
            b.textContent = "Importing…";
            await guard(S.importRows(col, docs), `Imported ${docs.length} rows`);
            closeDrawer();
          };
        };
        return null;
      }
    );
  }

  /* ── Set-your-own-password links ─────────────────── */
  function showInvite(name, email, token) {
    const link = location.origin + location.pathname + "#invite=" + token;
    const first = String(name || "").split(" ")[0];
    const mail = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent("Your login for the " + C.title)}&body=${encodeURIComponent(`Hi ${first},\n\nYou now have access to the ${C.title}. Open this link to choose your password (it works once and lasts 14 days):\n\n${link}\n\nAfter that, sign in at ${location.origin} with ${email} and your password.\n\nThanks`)}`;
    openDrawer(
      "Link for " + name,
      `<p>Send ${esc(first)} this link. They open it, choose their own password and they're in. It works once and lasts 14 days. Only someone with this link can set the password, so send it to ${esc(email)} only.</p>
    <p><input id="invite-link" type="text" readonly value="${esc(link)}" style="width:100%"></p>
    <div class="row"><button class="btn primary" id="copy-invite">Copy link</button><a class="btn" href="${esc(mail)}">Open an email to ${esc(first)}</a></div>`,
      body => {
        body.querySelector("#copy-invite").onclick = async () => {
          try {
            await navigator.clipboard.writeText(link);
            toast("Link copied");
          } catch (e) {
            body.querySelector("#invite-link").select();
            toast("Select the link and copy it");
          }
        };
        return null;
      }
    );
  }
  async function showSetPassword(token) {
    const L = $("#login");
    L.hidden = false;
    const r = await fetch("/api/invite/" + encodeURIComponent(token)).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    if (!r || !r.ok) {
      L.innerHTML = `<div class="box"><img src="img/nordic-group.svg" alt="Nordic Group"><h1>Link not working</h1><p>${esc(j.error || "This link has expired or been used.")} Ask Gabby for a new one, or sign in if you've already set your password.</p><button class="btn primary" id="go-login">Sign in</button></div>`;
      L.querySelector("#go-login").onclick = () => {
        history.replaceState(null, "", location.pathname);
        showLogin();
      };
      return;
    }
    L.innerHTML = `<form class="box" id="setpw-form"><img src="img/nordic-group.svg" alt="Nordic Group"><div class="title" style="margin:0"><h1>Welcome, ${esc(j.name.split(" ")[0])}</h1><p>Choose a password for ${esc(j.email)}. You'll use it with your email to sign in from now on.</p></div>
    <input type="email" name="username" value="${esc(j.email)}" autocomplete="username" hidden>
    <label>New password (10+ characters)<input name="password" type="password" minlength="10" autocomplete="new-password" required></label>
    <label>Type it again<input name="again" type="password" minlength="10" autocomplete="new-password" required></label>
    <p class="small" id="setpw-err" style="color:var(--red)" hidden></p><button class="btn primary">Set password and go in</button></form>`;
    L.querySelector("#setpw-form").onsubmit = async e => {
      e.preventDefault();
      const f = e.target,
        err = L.querySelector("#setpw-err");
      if (f.password.value !== f.again.value) {
        err.hidden = false;
        err.textContent = "The two passwords don't match.";
        return;
      }
      const r2 = await fetch("/api/invite", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password: f.password.value }),
      });
      const j2 = await r2.json().catch(() => ({}));
      if (!r2.ok) {
        err.hidden = false;
        err.textContent = j2.error || "Couldn't set it. Try again.";
        return;
      }
      location.replace(location.pathname);
    };
  }

  /* ── Login (Railway) ─────────────────────────────── */
  function showLogin() {
    const L = $("#login");
    L.hidden = false;
    L.innerHTML = `<form class="box" id="login-form"><img src="img/nordic-group.svg" alt="Nordic Group"><div class="title" style="margin:0"><h1>${esc(C.title.split(" ")[0])} <b>${esc(C.title.split(" ").slice(1).join(" "))}</b></h1><p>Sign in with your work email.</p></div>
    <label>Email<input name="email" type="email" autocomplete="username" required></label><label>Password<input name="password" type="password" autocomplete="current-password" required></label>
    <p class="small" id="login-err" style="color:var(--red)" hidden></p><button class="btn primary">Sign in</button><a href="#customers" id="to-public" class="small">Practitioner resources (no login) →</a></form>`;
    L.querySelector("#login-form").onsubmit = async e => {
      e.preventDefault();
      const f = e.target;
      try {
        await S.login(f.email.value.trim(), f.password.value);
        L.hidden = true;
        state.view = (ROLE_VIEWS[role()] || ["home"])[0];
        location.hash = state.view;
        renderNav();
        render();
      } catch (err) {
        const m = L.querySelector("#login-err");
        m.hidden = false;
        m.textContent = err.message === "login" ? "That email and password don't match." : err.message;
      }
    };
    L.querySelector("#to-public").onclick = () => {
      L.hidden = true;
    };
  }

  /* ── Render + routing ────────────────────────────── */
  function render() {
    const v = allowed(state.view) ? state.view : (ROLE_VIEWS[role()] || ["customers"])[0];
    state.view = v;
    renderNav();
    {
      const sb = $("#search");
      if (sb) sb.hidden = role() === "customer";
    }
    const crumbs = {
      home: "Overview",
      events: "Events",
      materials: "Materials catalogue",
      speakers: "Speakers and Educators",
      jobs: "Design jobs",
      social: "Social media",
      requests: "Requests",
      print: "Print",
      stock: "Materials catalogue",
      audit: "Stock take",
      translations: "Translations",
      instructions: "Test kit instructions",
      translator: "Your translations",
      tws: "Translation",
      activity: "Activity",
      tools: "Links",
      signature: "Email signature",
      sales: "Practitioner Support",
      warehouse: "Warehouse",
      customers: "Practitioner resources",
      people: "People",
    };
    $("#crumbs").textContent = `${C.org} · ${crumbs[v]}`;
    const scrollY = window.scrollY,
      focusId = document.activeElement && document.activeElement.id;
    if (!S.loaded && S.mode !== "api") {
      $("#view").innerHTML =
        `<p class="muted">${S.slow ? "The hub's data can't be reached yet. It will appear when the connection returns." : "Loading…"}</p>`;
      return;
    }
    loadThumbs();
    applyArt();
    if (["team", "admin"].includes(role()) && S.loaded) syncPdfs();
    $("#view").innerHTML = V[v]();
    pageBar();
    $("#view")
      .querySelectorAll(".drop")
      .forEach(el => {
        const l = el.textContent.trim().length;
        if (l > 3) el.style.fontSize = (l > 5 ? 16 : l > 4 ? 19 : 23) + "px";
      });
    window.scrollTo(0, scrollY);
    if (focusId === "search") $("#search").focus();
    if (focusId === "mat-q") {
      const el = $("#mat-q");
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    }
    const ids = [...D.tasks, ...D.print, ...D.stock, ...D.requests]
      .flatMap(o => [o.updatedBy, o.createdBy])
      .concat(D.activity.map(a => a.by))
      .filter(Boolean);
    S.resolveNames(ids).then(() => {
      if (!render.named) {
        render.named = true;
        render();
      }
    });
  }
  /* Printable to-do list: open jobs grouped by section, with tick boxes. Uses the Owner filter if one is picked. */
  function printTodo() {
    const who = state.jobOwner || "";
    const list = D.tasks.filter(t => t.status !== "Done" && (!who || t.owner === who));
    const pri = { High: 0, Normal: 1, Low: 2 };
    const secs = [...new Set([...(C.sections || []), ...list.map(t => t.section || "Other")])].filter(sec =>
      list.some(t => (t.section || "Other") === sec)
    );
    const row = t =>
      `<tr><td class="pt-box">☐</td><td><b>${esc(t.title || "Untitled")}</b>${t.priority === "High" ? ' <span class="pt-hi">High</span>' : ""}${t.waitingOn ? `<div class="pt-sub">Waiting on: ${esc(t.waitingOn)}</div>` : ""}${t.notes ? `<div class="pt-sub">${esc(String(t.notes).slice(0, 160))}</div>` : ""}</td><td>${esc(t.status || "To do")}</td><td>${esc(who ? "" : t.owner || "")}</td><td class="pt-due${t.due && t.due < today() ? " late" : ""}">${t.due ? esc(fmtDateY(t.due)) : ""}</td></tr>`;
    const html = `<div id="print-todo"><h1>To-do list${who ? " · " + esc(who) : ""}</h1><p class="pt-meta">Design &amp; Marketing Hub · printed ${esc(fmtDateY(today()))} · ${pl(list.length, "open job")}</p>
    ${secs
      .map(sec => {
        const its = list
          .filter(t => (t.section || "Other") === sec)
          .sort((a, b) => (pri[a.priority] ?? 1) - (pri[b.priority] ?? 1) || (a.due || "9").localeCompare(b.due || "9"));
        return `<h2>${esc(sec)} <span>${its.length}</span></h2><table><thead><tr><th></th><th>Job</th><th>Status</th><th>${who ? "" : "Owner"}</th><th>Due</th></tr></thead><tbody>${its.map(row).join("")}</tbody></table>`;
      })
      .join("")}
    <h2>Notes</h2><div class="pt-lines">${"<div></div>".repeat(6)}</div></div>`;
    document.getElementById("print-todo")?.remove();
    document.body.insertAdjacentHTML("beforeend", html);
    document.body.classList.add("printing-todo");
    const done = () => {
      document.body.classList.remove("printing-todo");
      document.getElementById("print-todo")?.remove();
      window.removeEventListener("afterprint", done);
    };
    window.addEventListener("afterprint", done);
    setTimeout(() => window.print(), 50);
  }
  /* Option B: every page opens with a blue title bar that names the hub */
  function pageBar() {
    const view = $("#view"),
      first = view.querySelector(".title, .hero");
    if (!first) return;
    let block = first;
    while (block.parentElement && block.parentElement !== view) block = block.parentElement;
    if (block !== view.firstElementChild) return;
    const bar = document.createElement("div");
    bar.className = "pagebar";
    bar.innerHTML = `<div class="pagebar-eyebrow">${esc(C.hubName || "Design & Marketing Hub")}</div>`;
    view.insertBefore(bar, block);
    bar.appendChild(block);
    block.style.marginBottom = "0";
    if (["materials", "stock", "audit"].includes(state.view) && allowed("audit") && (isTeam() || role() === "warehouse"))
      bar.insertAdjacentHTML("afterend", stockTabs(state.view === "audit" && state.auditId ? "audit" : state.view));
  }
  let pending = 0;
  S.on(() => {
    if (
      !$("#drawer").hidden &&
      document.activeElement &&
      $("#drawer").contains(document.activeElement) &&
      ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)
    ) {
      pending = 1;
      renderNav();
      return;
    }
    render();
  });

  function route() {
    const h = location.hash.slice(1);
    if (h && V[h]) state.view = h;
    render();
    $("#side").classList.remove("open");
  }
  window.addEventListener("hashchange", route);

  /* ── Events (delegated) ──────────────────────────── */
  document.addEventListener("click", async e => {
    const ptd = e.target.closest("[data-printtodo]");
    if (ptd) {
      const prev = state.jobOwner;
      if (ptd.dataset.printtodo === "me") state.jobOwner = state.overviewFor || S.me.name;
      printTodo();
      state.jobOwner = prev;
      return;
    }
    const mi = e.target.closest("[data-mivdr]");
    if (mi) {
      const code = mi.dataset.mivdr,
        v = !isNonIvdr(code);
      await guard(
        S.save("matfiles", { id: code, nonIvdr: v }, (v ? "Marked non-IVDR: " : "Marked IVDR-compliant: ") + matName(code)),
        v ? "Marked as non-IVDR" : "Marked as IVDR-compliant"
      );
      openMaterial(code);
      return;
    }
    const mr = e.target.closest("[data-mretire]");
    if (mr) {
      const code = mr.dataset.mretire,
        ret = !filesFor(code).retired;
      await guard(
        S.save("matfiles", { id: code, retired: ret, retiredAt: ret ? today() : "" }, (ret ? "Retired " : "Back in use: ") + matName(code)),
        ret ? "Marked as retired" : "Back in use"
      );
      closeDrawer();
      render();
      return;
    }
    if (e.target.closest("[data-tiadd]")) {
      openTIAdd();
      return;
    }
    const th = e.target.closest("[data-tihide]");
    if (th) {
      if (!isHubAdmin()) return;
      const [test, lang] = th.dataset.tihide.split("|");
      if (!th.dataset.sure) {
        th.dataset.sure = "1";
        th.textContent = "Tap again to remove";
        return;
      }
      const id = "ti_" + (test + "_" + lang).toLowerCase().replace(/[^a-z0-9]+/g, "_");
      const cur = (D.testdocs || []).find(d => d.id === id) || {};
      await guard(S.save("testdocs", { ...cur, id, test, lang, hidden: true }), "Removed");
      return;
    }
    const qu = e.target.closest("[data-qupd]");
    if (qu) {
      let pre = {};
      try {
        pre = JSON.parse(qu.dataset.qupd);
      } catch (err) {}
      openRecord("quotes", null, "", { ...pre, date: today() });
      return;
    }
    const dl = e.target.closest("[data-del]");
    if (dl) {
      if (!isHubAdmin()) return;
      const [col, id] = dl.dataset.del.split("|");
      const doc = (D[col] || []).find(x => x.id === id);
      if (!doc) return;
      if (!dl.dataset.sure) {
        dl.dataset.sure = "1";
        dl.textContent = "Tap again to delete " + (dl.dataset.what || "this");
        return;
      }
      if (col === "audits") for (const c of (D.auditcounts || []).filter(c => c.audit === id)) await S.remove("auditcounts", c);
      await guard(S.remove(col, doc), "Deleted");
      closeDrawer();
      if (col === "translations" && state.view === "tws") location.hash = "translations";
      if (col === "audits") state.auditId = "";
      render();
      return;
    }
    const mh = e.target.closest("[data-mhide]");
    if (mh) {
      if (!isHubAdmin()) return;
      const code = mh.dataset.mhide,
        hide = !filesFor(code).hidden;
      await guard(
        S.save("matfiles", { id: code, hidden: hide }, (hide ? "Hid " : "Showed ") + matName(code)),
        hide ? "Hidden from the hub" : "Showing again"
      );
      closeDrawer();
      render();
      return;
    }
    const tw = e.target.closest("[data-tws]");
    if (tw) {
      closeDrawer();
      openTws(tw.dataset.tws);
      return;
    }
    const tx = e.target.closest("[data-twsx]");
    if (tx) {
      await twsAction(tx.dataset.twsx);
      return;
    }
    const sm = e.target.closest("[data-segmem]");
    if (sm) {
      const t = (D.translations || []).find(x => x.id === state.tId);
      const s = t && (t.segments || []).find(x => x.id === sm.dataset.segmem);
      const mem = s && memory(t.to, s.src);
      if (mem) {
        await saveSeg(s.id, { tr: mem.tr });
        render();
      }
      return;
    }
    const gd = e.target.closest("[data-gldel]");
    if (gd) {
      const g = (D.glossary || []).find(x => x.id === gd.dataset.gldel);
      if (g) await guard(S.remove("glossary", g), "Term removed");
      return;
    }
    const tp = e.target.closest("[data-tping]");
    if (tp) {
      const t = (D.translations || []).find(x => x.id === tp.dataset.tping);
      if (t) pingTranslator(t, ["To translate"].includes(t.status) ? "assigned" : t.status === "Changes needed" ? "changes" : "reminder");
      return;
    }
    const tj = e.target.closest("[data-tjob]");
    if (tj) {
      openTJob(tj.dataset.tjob);
      return;
    }
    if (e.target.closest("[data-tnew]")) {
      newTJob();
      return;
    }
    const ts = e.target.closest("[data-tset]");
    if (ts) {
      const [id, st] = ts.dataset.tset.split("|");
      await setTStatus(id, st);
      return;
    }
    const te = e.target.closest("[data-tedit]");
    if (te) {
      editTJob(te.dataset.tedit);
      return;
    }
    const au = e.target.closest("[data-audit]");
    if (au) {
      state.auditId = au.dataset.audit;
      state.auditShow = "all";
      state.auditQ = "";
      if (state.view !== "audit") location.hash = "audit";
      render();
      return;
    }
    const ash = e.target.closest("[data-ashow]");
    if (ash) {
      state.auditShow = ash.dataset.ashow;
      render();
      return;
    }
    const af = e.target.closest("[data-auditfinish]");
    if (af) {
      const a = (D.audits || []).find(x => x.id === af.dataset.auditfinish);
      if (!a) return;
      const st = auditStats(a);
      if (!af.dataset.sure) {
        af.dataset.sure = "1";
        af.textContent = `Tap again: update ${st.done} counted item${st.done === 1 ? "" : "s"}${st.items.length - st.done ? ` (${st.items.length - st.done} not counted stay as they are)` : ""}`;
        return;
      }
      af.disabled = true;
      await guard(finishAudit(a));
      render();
      return;
    }
    const cf = e.target.closest("[data-copyfn]");
    if (cf) {
      const t = cf.parentElement.querySelector("code").textContent;
      try {
        await navigator.clipboard.writeText(t);
        toast("Copied " + t);
      } catch (err) {
        toast("Copy was blocked; select the name and copy it");
      }
      return;
    }
    if (e.target.closest("[data-naming-guide]")) {
      openNamingGuide();
      return;
    }
    const zb = e.target.closest("[data-zoom]");
    if (zb) {
      e.preventDefault();
      openZoom(zb.dataset.zoom);
      return;
    }
    const ar = e.target.closest("[data-artreset]");
    if (ar) {
      const code = ar.dataset.artreset;
      await guard(S.save("matfiles", { id: code, art: "", artName: "" }, "Artwork for " + matName(code)), "Back to the catalogue picture");
      applyArt();
      openMaterial(code);
      return;
    }
    const t = e.target;
    if (t.closest("[data-close]")) {
      closeDrawer();
      if (pending) {
        pending = 0;
        render();
      }
      return;
    }
    const done = t.closest("[data-done]");
    if (done) {
      e.stopPropagation();
      const job = D.tasks.find(x => x.id === done.dataset.done);
      if (job && canW())
        guard(
          S.save("tasks", { id: job.id, status: job.status === "Done" ? "To do" : "Done" }),
          job.status === "Done" ? "Reopened" : "Done ✓"
        );
      return;
    }
    const so = t.closest("[data-signoff]");
    if (so) {
      e.stopPropagation();
      const [col, id] = so.dataset.signoff.split(":");
      const rec = D[col].find(x => x.id === id);
      if (!rec) return;
      await guard(
        (async () => {
          await S.save(
            col,
            col === "social"
              ? { id, status: "Approved", approvedBy: S.me.name }
              : { id, status: "In progress", waitingOn: "", approvedBy: S.me.name }
          );
          await S.comment(col, rec, "Signed off");
        })(),
        "Signed off"
      );
      return;
    }
    const sb = t.closest("[data-sendback]");
    if (sb) {
      e.stopPropagation();
      const [col, id] = sb.dataset.sendback.split(":");
      const rec = D[col].find(x => x.id === id);
      if (!rec) return;
      await guard(
        S.save(col, col === "social" ? { id, status: "Changes needed" } : { id, status: "In progress", waitingOn: "" }),
        "Sent back. Add a note saying what to change."
      );
      openRecord(col, D[col].find(x => x.id === id) || rec);
      setTimeout(() => document.querySelector('[data-tab="h"]')?.click(), 50);
      return;
    }
    const rd = t.closest("[data-ready]");
    if (rd) {
      e.stopPropagation();
      guard(S.save("social", { id: rd.dataset.ready, status: "Ready for sign-off" }), "Sent for sign-off");
      return;
    }
    const smb = t.closest("[data-sm]");
    if (smb) {
      state.socialMode = smb.dataset.sm;
      render();
      return;
    }
    const pk = t.closest("[data-pack]");
    if (pk) {
      const [id, st] = pk.dataset.pack.split(":");
      guard(S.save("requests", { id, pack: st, ...(st === "Dispatched" ? { status: "Done" } : {}) }), st);
      return;
    }
    const adj = t.closest("[data-adj]");
    if (adj) {
      const [id, n] = adj.dataset.adj.split(":");
      const s = D.stock.find(x => x.id === id);
      if (s) guard(adjustStock(s, Number(n), "Shelf count"));
      return;
    }
    const erq = t.closest("[data-evreq]");
    if (erq) {
      e.preventDefault();
      e.stopPropagation();
      openEventRequest(erq.dataset.evreq);
      return;
    }
    const evb = t.closest("[data-event]");
    if (evb) {
      e.preventDefault();
      e.stopPropagation();
      closeDrawer();
      state.eventId = evb.dataset.event;
      if (state.view !== "events") location.hash = "events";
      else render();
      window.scrollTo(0, 0);
      return;
    }
    const mb = t.closest("[data-mat]");
    if (mb) {
      e.preventDefault();
      e.stopPropagation();
      openMaterial(mb.dataset.mat);
      return;
    }
    const ma = t.closest("[data-mact]");
    if (ma) {
      e.preventDefault();
      const [act, code] = ma.dataset.mact.split("|");
      materialAction(act, code);
      return;
    }
    const pm = t.closest("[data-pmat]");
    if (pm) {
      e.preventDefault();
      openPracMaterial(pm.dataset.pmat);
      return;
    }
    const ms = t.closest("[data-msec]");
    if (ms) {
      state.matSec = ms.dataset.msec;
      render();
      return;
    }
    const mst = t.closest("[data-mstock]");
    if (mst) {
      state.matStock = mst.dataset.mstock;
      render();
      return;
    }
    const mc = t.closest("[data-mcat]");
    if (mc) {
      state.matSec = "";
      state.matCat = mc.dataset.mcat;
      render();
      window.scrollTo(0, 0);
      return;
    }
    const kd = t.closest("[data-kitdel]");
    if (kd) {
      e.stopPropagation();
      const [id, i] = kd.dataset.kitdel.split("|");
      const ev = evById(id);
      if (!ev) return;
      const kit = (ev.kit || []).slice();
      const gone = kit.splice(Number(i), 1)[0];
      guard(S.save("events", { id, kit }), "Removed " + ((gone && gone.item) || "item"));
      return;
    }
    const en = t.closest("[data-evnew]");
    if (en) {
      const [col, id] = en.dataset.evnew.split("|");
      const ev = evById(id) || {};
      openRecord(col, null, "", {
        eventId: id,
        ...(col === "tasks" ? { section: "Events" } : {}),
        ...(col === "social" ? { campaign: ev.name, status: "Idea" } : {}),
        ...(col === "print" ? { status: "To print" } : {}),
      });
      return;
    }
    if (t.closest(".nav-link")) {
      state.eventId = "";
      if (t.closest(".nav-link").getAttribute("href") === "#" + state.view) {
        e.preventDefault();
        render();
      }
    }
    const op = t.closest("[data-open]");
    if (op && !t.closest("a.go") && !t.closest("[data-art]")) {
      e.preventDefault();
      const [col, id] = op.dataset.open.split(":");
      const rec = (D[col] || []).find(x => x.id === id);
      if (!rec) {
        toast("That item has been deleted");
        return;
      }
      let extras = "";
      if (col === "requests" && canW())
        extras = `<div class="card tint" style="margin-top:16px"><h3>Turn into a design job</h3><p class="small muted">Creates a job in Priorities, linked to this request, and marks the request accepted.</p><button class="btn primary" id="rel-task">Make a design job</button></div>`;
      if (col === "stock" && canW())
        extras = `<div class="card tint" style="margin-top:16px"><h3>Count in or out</h3><form class="quick" id="adj-form"><input name="n" type="number" placeholder="+50 or −20" aria-label="Change" style="max-width:130px"><input name="why" type="text" placeholder="Reason (event, delivery…)" aria-label="Reason"><button class="btn">Apply</button></form><button class="btn ghost" id="reorder" style="margin-top:8px;padding-left:0">Add a reorder to the print list →</button></div>`;
      openRecord(col, rec, extras);
      return;
    }
    const nw = t.closest("[data-new]");
    if (nw) {
      openRecord(nw.dataset.new, null, "", nw.dataset.preset === "order" ? { status: "Ordered", ordered: today(), currency: "GBP" } : null);
      return;
    }
    const imp = t.closest("[data-import]");
    if (imp) {
      openImport(imp.dataset.import);
      return;
    }
    const jm = t.closest("[data-jm]");
    if (jm) {
      state.jobsMode = jm.dataset.jm;
      remember();
      render();
      return;
    }
    const ptab = t.closest("[data-ptab]");
    if (ptab) {
      state.printTab = ptab.dataset.ptab;
      state.printFilter = "";
      render();
      return;
    }
    const pf = t.closest("[data-pf]");
    if (pf) {
      state.printFilter = pf.dataset.pf;
      if (state.view === "print") {
        e.preventDefault();
        render();
      }
      return;
    }
    if (t.id === "send-req") {
      const form = $("#rec-form");
      if (!form.reportValidity()) return;
      const vals = readForm(form, F.requests);
      try {
        await S.save("requests", { ...vals, status: "New" });
      } catch (err) {
        toast("Couldn't send: " + (err.message || "try again"));
        return;
      }
      toast("Sent to the studio");
      mailCopy(vals);
      return;
    }
    if (t.id === "restore") {
      const txt = (document.getElementById("restore-text") || {}).value || "";
      let body;
      try {
        body = JSON.parse(txt);
      } catch (err) {
        toast("That doesn't look like a backup. Copy it again and paste the whole thing.");
        return;
      }
      t.disabled = true;
      try {
        const r = await fetch("/api/import", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.error || "failed");
        toast(`Brought in ${j.imported} items`);
        setTimeout(() => location.reload(), 1200);
      } catch (err) {
        toast("Couldn't bring it in: " + (err.message || "try again"));
        t.disabled = false;
      }
      return;
    }
    const sr = t.closest("[data-spkrestore]");
    if (sr) {
      const sp0 = (SPK || []).find(x => x.id === sr.dataset.spkrestore);
      await guard(
        S.save("speakers", { id: sr.dataset.spkrestore, removed: false, removedAt: "" }, "Restored speaker " + (sp0 ? sp0.name : "")),
        "Restored"
      );
      render();
      return;
    }
    const sp = t.closest("[data-spk]");
    if (sp) {
      openSpeaker(sp.dataset.spk);
      return;
    }
    const saz = t.closest("[data-spkaz]");
    if (saz) {
      const el = document.querySelector(`.spk-group[id$="-${saz.dataset.spkaz}"]`);
      if (el) el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
      return;
    }
    const spg = t.closest("[data-spkg]");
    if (spg) {
      state.spkG = spg.dataset.spkg;
      render();
      return;
    }
    if (t.id === "copy-speakers") {
      const link = location.origin + location.pathname + "#speakers";
      try {
        await navigator.clipboard.writeText(link);
        toast("Link copied: " + link);
      } catch (err) {
        prompt("Copy this link:", link);
      }
      return;
    }
    if (t.id === "copy-prac") {
      const link = location.origin + location.pathname + "#customers";
      try {
        await navigator.clipboard.writeText(link);
        toast("Link copied: " + link);
      } catch (err) {
        prompt("Copy this link:", link);
      }
      return;
    }
    if (t.id === "backup") {
      try {
        await navigator.clipboard.writeText(S.exportAll());
        toast("Backup copied");
      } catch (err) {
        toast("Copy was blocked by the browser");
      }
      return;
    }
    if (t.id === "menu-btn") {
      $("#side").classList.toggle("open");
      return;
    }
    if (t.id === "signout") {
      S.logout();
      return;
    }
    if (t.id === "signin") {
      showLogin();
      return;
    }
    const ue = t.closest("[data-user]");
    if (ue) {
      const u = people.find(x => x.id === ue.dataset.user);
      openUser(u);
      return;
    }
  });
  document.addEventListener("submit", async e => {
    const cf = e.target.closest("[data-count]");
    if (cf) {
      e.preventDefault();
      const s = D.stock.find(x => x.id === cf.dataset.count);
      const v = cf.elements.n.value.trim();
      if (!s || v === "" || Number(v) === Number(s.onHand)) return;
      const n = Math.max(0, Math.round(Number(v))),
        prev = s.onHand;
      await guard(
        (async () => {
          await S.save("stock", { id: s.id, onHand: n });
          await S.comment("stock", s, `Counted ${n}${counted(s) ? " (was " + prev + ")" : ""}`);
        })(),
        "Saved"
      );
      return;
    }
    const qs = e.target.closest("[data-quick-social]");
    if (qs) {
      e.preventDefault();
      const v = qs.elements.t.value.trim();
      if (!v) return;
      qs.reset();
      await guard(
        S.save("social", { title: v, status: "Idea", owner: byFocus("social"), maker: byFocus("maker"), approver: byFocus("approver") }),
        "Idea added"
      );
      return;
    }
    const ga = e.target.closest("[data-gladd]");
    if (ga) {
      e.preventDefault();
      const term = ga.querySelector('[name="term"]').value.trim(),
        tr2 = ga.querySelector('[name="tr"]').value.trim();
      if (!term || !tr2) return;
      await guard(S.save("glossary", { lang: ga.dataset.gladd, term, tr: tr2 }, "Glossary: " + term), "Term added");
      return;
    }
    const tr = e.target.closest("[data-tresult]");
    if (tr) {
      e.preventDefault();
      const id = tr.dataset.tresult,
        t = (D.translations || []).find(x => x.id === id);
      if (!t) return;
      const file = tr.querySelector('[name="file"]').files[0],
        link = tr.querySelector('[name="link"]').value.trim(),
        msg = tr.querySelector('[name="msg"]').value.trim();
      const doc = { id };
      if (file) {
        try {
          const assets = window.claude && (await window.claude.use("assets"));
          if (!assets) {
            toast("Uploading isn't available here; paste a link instead");
            return;
          }
          toast("Uploading " + file.name + "…");
          const r = await assets.upload(file);
          doc.result = r.url;
          doc.resultName = file.name;
        } catch (err) {
          toast("Upload failed: " + (err.message || "try again"));
          return;
        }
      } else if (link) {
        doc.result = link;
        doc.resultName = "";
      }
      doc.log = tLog(t, [file ? "Attached " + file.name : link ? "Added a link" : "", msg].filter(Boolean).join(" · ") || "Updated");
      await guard(S.save("translations", doc), "Saved");
      openTJob(id);
      return;
    }
    const la = e.target.closest("[data-linkadd]");
    if (la) {
      e.preventDefault();
      const v = {
        title: la.querySelector('[name="title"]').value.trim(),
        url: la.querySelector('[name="url"]').value.trim(),
        note: la.querySelector('[name="note"]').value.trim(),
      };
      if (!v.title || !safeUrl(v.url)) {
        toast("Add a name and a full link starting https://");
        return;
      }
      await guard(S.save("links", v, "Added link " + v.title), "Link added");
      return;
    }
    const an = e.target.closest("[data-auditnew]");
    if (an) {
      e.preventDefault();
      const loc = an.querySelector('[name="location"]').value,
        cat = an.querySelector('[name="category"]').value,
        country = an.querySelector('[name="country"]').value;
      if (country && loc && countryOf(loc) && countryOf(loc) !== country) {
        toast(`${loc} isn't in ${country}. Pick a location in ${country}, or "Everywhere".`);
        return;
      }
      const name =
        an.querySelector('[name="name"]').value.trim() ||
        `${loc || country || "All locations"}${cat ? " · " + cat : ""}, ${new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`;
      const id = "au" + Date.now().toString(36);
      const a0 = { id, country, location: loc, category: cat };
      const expected = {};
      auditItems(a0).forEach(x => (expected[x.id] = x.onHand ?? ""));
      await guard(
        S.save(
          "audits",
          { id, name, country, location: loc, category: cat, status: "In progress", startedBy: S.me.name, expected },
          "Started stock take " + name
        ),
        "Stock take started"
      );
      state.auditId = id;
      render();
      return;
    }
    const rc = e.target.closest("[data-reservecode]");
    if (rc) {
      e.preventDefault();
      const pre = rc.querySelector('[name="pre"]').value,
        name = rc.querySelector('[name="name"]').value.trim();
      if (!name) return;
      const id = nextCode(pre);
      await guard(S.save("newcodes", { id, name, by: S.me.name }, "Reserved " + id), "Reserved " + id);
      openNamingGuide();
      return;
    }
    const ma = e.target.closest("[data-matart]");
    if (ma) {
      e.preventDefault();
      const code = ma.dataset.matart,
        file = ma.querySelector('[name="artFile"]').files[0];
      if (!file) return;
      if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
        toast("Use a JPG, PNG or WebP picture");
        return;
      }
      try {
        const assets = window.claude && (await window.claude.use("assets"));
        if (!assets) {
          toast("Uploading isn't available here");
          return;
        }
        toast("Uploading " + file.name + "…");
        const r = await assets.upload(file);
        await guard(S.save("matfiles", { id: code, art: r.url, artName: file.name }, "Artwork for " + matName(code)), "Artwork replaced");
      } catch (err) {
        toast("Upload failed: " + (err.message || "try again"));
        return;
      }
      applyArt();
      openMaterial(code);
      return;
    }
    const mf = e.target.closest("[data-matfiles]");
    if (mf) {
      e.preventDefault();
      const code = mf.dataset.matfiles,
        cur = filesFor(code),
        doc = { id: code };
      for (const k of ["web", "print"]) {
        const file = mf.querySelector(`[name="${k}File"]`).files[0],
          link = mf.querySelector(`[name="${k}"]`).value.trim();
        if (file) {
          try {
            const assets = window.claude && (await window.claude.use("assets"));
            if (!assets) {
              toast("Uploading isn't available here; paste a link instead");
              return;
            }
            toast("Uploading " + file.name + "…");
            const r = await assets.upload(file);
            doc[k] = r.url;
            doc[k + "Name"] = file.name;
          } catch (err) {
            toast("Upload failed: " + (err.message || "try again"));
            return;
          }
        } else if (link) doc[k] = link;
        else if (cur[k] && !/^https?:/.test(cur[k])) doc[k] = cur[k];
        else doc[k] = "";
      }
      await guard(S.save("matfiles", doc, "PDFs for " + matName(code)), "PDFs saved");
      openMaterial(code);
      return;
    }
    const ka = e.target.closest("[data-kitadd]");
    if (ka) {
      e.preventDefault();
      const ev = evById(ka.dataset.kitadd);
      const raw = ka.querySelector('[name="m"]').value.trim();
      if (!ev || !raw) return;
      const code = codesIn(raw)[0] || "";
      const name = code ? matName(code) : raw;
      const qty = ka.querySelector('[name="q"]').value.trim(),
        group = ka.querySelector('[name="g"]').value.trim();
      await guard(
        S.save("events", { id: ev.id, kit: [...(ev.kit || []), { ref: code, item: name, qty: qty || "1", group: group || "Kit" }] }),
        code && regionClash(ev, code) ? "Added, but note: " + regionClash(ev, code) : "Added to the kit"
      );
      ka.reset();
      return;
    }
    const kp = e.target.closest("[data-kitpick]");
    if (kp) {
      e.preventDefault();
      const code = kp.dataset.kitpick;
      const ev = D.events.find(x => x.name === kp.querySelector('[name="e"]').value);
      if (!ev) return;
      await guard(
        S.save("events", {
          id: ev.id,
          kit: [
            ...(ev.kit || []),
            {
              ref: code,
              item: matName(code),
              qty: kp.querySelector('[name="q"]').value || "1",
              group: kp.querySelector('[name="g"]').value || "Kit",
            },
          ],
        }),
        regionClash(ev, code) ? "Added, but note: " + regionClash(ev, code) : "Added to " + ev.name
      );
      closeDrawer();
      return;
    }
    const q = e.target.closest("[data-quick]");
    if (q) {
      e.preventDefault();
      const v = q.elements.t.value.trim();
      if (!v) return;
      q.reset();
      await guard(
        S.save("tasks", {
          title: v,
          section: q.dataset.quick,
          status: "To do",
          priority: q.dataset.quick === "Priorities" ? "High" : "Normal",
        }),
        "Added"
      );
      return;
    }
    if (e.target.id === "user-form") {
      e.preventDefault();
      const g = k => e.target.querySelector(`[name="${k}"]`).value;
      const r = await fetch("/api/users", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: g("name"), email: g("email"), role: g("role"), password: g("password") }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok) {
        people = null;
        render();
        if (j.token) showInvite(g("name"), g("email"), j.token);
        else toast("Added. Send them their password privately.");
      } else toast(j.error || "Couldn't add");
    }
  });
  document.addEventListener("input", e => {
    const nb = e.target.closest("[data-naming]");
    if (!nb) return;
    const m = MAT[nb.dataset.naming];
    if (!m) return;
    const base = fileBase(
      m,
      nb.querySelector('[name="ver"]').value,
      nb.querySelector('[name="mmyy"]').value.replace(/\D/g, "").slice(0, 4)
    );
    nb.querySelectorAll("[data-fn]").forEach(c => (c.textContent = `${base}_${c.dataset.fn}.pdf`));
  });
  document.addEventListener("input", e => {
    if (e.target.id === "mat-q") {
      clearTimeout(window.__mq);
      const v = e.target.value;
      window.__mq = setTimeout(() => {
        state.q = v.trim().toLowerCase();
        const s = $("#search");
        if (s) s.value = v;
        render();
      }, 250);
    }
  });
  document.addEventListener("input", e => {
    if (e.target.id !== "spk-q") return;
    clearTimeout(window.__sq);
    const v = e.target.value;
    window.__sq = setTimeout(() => {
      state.spkQ = v;
      render();
      const n = $("#spk-q");
      if (n) {
        n.focus();
        n.setSelectionRange(v.length, v.length);
      }
    }, 200);
  });
  document.addEventListener("change", e => {
    if (e.target.id === "show-retired") {
      state.showRetired = e.target.checked;
      render();
      return;
    }
    if (e.target.id === "mat-stock") {
      state.matStock = e.target.value;
      render();
      return;
    }
    if (e.target.id === "ti-lang") {
      state.tiLang = e.target.value;
      render();
      return;
    }
    if (e.target.id === "ti-q") {
      state.tiQ = e.target.value;
      render();
      return;
    }
    if (e.target.id === "show-hidden") {
      state.showHidden = e.target.checked;
      render();
      return;
    }
    if (e.target.matches?.("[data-twsup],[data-twsimport]")) {
      const f = e.target.files[0];
      if (f) twsUpload(f, e.target.hasAttribute("data-twsimport"));
      e.target.value = "";
      return;
    }
    const so = e.target.closest?.("[data-segok]");
    if (so) {
      saveSeg(so.dataset.segok, { ok: so.checked });
      so.closest("tr").classList.toggle("seg-ok", so.checked);
      return;
    }
    const sn = e.target.closest?.("[data-segnote]");
    if (sn) {
      saveSeg(sn.dataset.segnote, { note: sn.value.trim() });
      return;
    }
    if (["t-lang", "t-who", "t-as"].includes(e.target.id)) {
      state[{ "t-lang": "tLang", "t-who": "tWho", "t-as": "tAs" }[e.target.id]] = e.target.value;
      render();
      return;
    }
    if (e.target.id === "t-done") {
      state.tDone = e.target.checked;
      render();
      return;
    }
    const ci = e.target.closest("[data-count],[data-damaged],[data-cnote]");
    if (ci) {
      const sid = ci.dataset.count || ci.dataset.damaged || ci.dataset.cnote,
        f = ci.dataset.count ? "n" : ci.dataset.damaged ? "damaged" : "note";
      saveCount(sid, f, ci.value.trim());
      return;
    }
    if (e.target.id === "audit-q") {
      state.auditQ = e.target.value;
      render();
      return;
    }
    const t = e.target;
    if (t.id === "job-owner") {
      state.jobOwner = t.value;
      render();
    }
    if (t.id === "show-done") {
      state.showDone = t.checked;
      remember();
      render();
    }
    if (t.id === "feed-who") {
      state.feedWho = t.value;
      render();
    }
    if (t.id === "pr-year") {
      state.printYear = t.value;
      render();
    }
    if (t.id === "pr-mat") {
      state.printMat = t.value;
      render();
    }
    if (t.id === "q-mat") {
      state.quoteMat = t.value;
      render();
    }
    if (t.id === "q-src") {
      state.quoteSrc = t.value;
      render();
    }
    if (t.id === "mat-region") {
      state.matRegion = t.value;
      render();
    }
    if (t.id === "mat-format") {
      state.matFormat = t.value;
      render();
    }
    if (t.id === "mat-used") {
      state.matUsed = t.value;
      render();
    }
    if (t.id === "mat-action") {
      state.matAction = t.checked;
      render();
    }
    if (t.id === "mat-ivdr") {
      state.matIvdr = t.value;
      render();
    }
    if (t.id === "mat-group") {
      state.matGroup = t.value;
      render();
    }
    if (t.id === "mat-brand") {
      state.matBrand = t.value;
      render();
    }
    if (t.id === "mat-lang") {
      state.matLang = t.value;
      render();
    }
    if (t.id === "overview-for") {
      state.overviewFor = t.value;
      remember();
      render();
    }
    if (t.id === "as") {
      state.as = t.value;
      remember();
      render();
    }
    if (t.id === "who") {
      S.setLocalName(t.value);
    }
  });
  $("#search").addEventListener("input", e => {
    state.q = e.target.value.trim().toLowerCase();
    clearTimeout(render.t);
    render.t = setTimeout(render, 120);
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && !$("#drawer").hidden) closeDrawer();
  });

  /* drag and drop on the board */
  document.addEventListener("dragstart", e => {
    const j = e.target.closest?.("[data-drag]");
    if (j) e.dataTransfer.setData("text/plain", j.dataset.drag);
  });
  document.addEventListener("dragover", e => {
    const c = e.target.closest?.("[data-drop],[data-drop-social]");
    if (c) {
      e.preventDefault();
      c.classList.add("drag");
    }
  });
  document.addEventListener("dragleave", e => {
    const c = e.target.closest?.("[data-drop],[data-drop-social]");
    if (c) c.classList.remove("drag");
  });
  document.addEventListener("drop", e => {
    const cs = e.target.closest?.("[data-drop-social]");
    if (cs) {
      e.preventDefault();
      const id = e.dataTransfer.getData("text/plain");
      const p = D.social.find(x => x.id === id);
      if (p && p.status !== cs.dataset.dropSocial && canW())
        guard(saveWithSideEffects("social", { id, status: cs.dataset.dropSocial }, p), "Moved to " + cs.dataset.dropSocial);
      return;
    }
    const c = e.target.closest?.("[data-drop]");
    if (!c) return;
    e.preventDefault();
    c.classList.remove("drag");
    const id = e.dataTransfer.getData("text/plain");
    const job = D.tasks.find(x => x.id === id);
    if (job && job.status !== c.dataset.drop && canW())
      guard(saveWithSideEffects("tasks", { id, status: c.dataset.drop }, job), "Moved to " + c.dataset.drop);
  });

  function openUser(u) {
    openDrawer(
      u.name,
      `<form class="form" id="edit-user"><label class="full">Name<input name="name" type="text" value="${esc(u.name)}"></label>
    ${S.me.owner && u.id !== S.me.id ? `<label>Team<select name="role">${roleOpts(u.role)}</select><small class="muted">Changes what they see the next time they open the hub.</small></label>` : `<label>Team<select name="role" disabled>${roleOpts(u.role)}</select><small class="muted">${u.id === S.me.id && S.me.owner ? "Your own account always stays admin." : "Only Gabby can change someone's team."}</small></label>`}
    <label>New password<input name="password" type="text" minlength="10" placeholder="Leave blank to keep"></label>
    <label class="full" style="flex-direction:row;gap:8px;align-items:center"><input type="checkbox" name="active"${u.active !== false ? " checked" : ""} style="width:20px;height:20px"> Can sign in</label>
    <div class="full row"><button class="btn primary">Save</button><button type="button" class="btn" id="new-invite">${u.pending ? "Get their set-password link again" : "Send a link to choose a new password"}</button></div></form>`,
      body => {
        body.querySelector("#new-invite").onclick = async () => {
          const r = await fetch("/api/users/" + encodeURIComponent(u.id) + "/invite", { method: "POST", credentials: "same-origin" });
          const j = await r.json().catch(() => ({}));
          if (r.ok) showInvite(u.name, u.email, j.token);
          else toast(j.error || "Couldn't make a link");
        };
        body.querySelector("#edit-user").onsubmit = async e => {
          e.preventDefault();
          const q = k => e.target.querySelector(`[name="${k}"]`);
          const f = { name: q("name"), role: q("role"), password: q("password"), active: q("active") };
          const r = await fetch("/api/users/" + encodeURIComponent(u.id), {
            method: "PUT",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: f.name.value,
              role: f.role.value,
              password: f.password.value || undefined,
              active: f.active.checked,
            }),
          });
          if (r.ok) {
            toast("Saved");
            people = null;
            closeDrawer();
            render();
          } else toast((await r.json()).error || "Couldn't save");
        };
        return null;
      }
    );
  }

  /* ── Start ───────────────────────────────────────── */
  $("#hub-title").textContent = C.title;
  $("#hub-org").textContent = C.org;
  const modeEl = $("#mode");
  (async () => {
    render();
    const mode = await S.init(C.backend || "auto");
    modeEl.textContent = { artifact: "Shared · signed changes", api: "Live", local: "Demo · this browser only" }[mode];
    modeEl.classList.toggle("demo", mode === "local");
    const inv = location.hash.match(/^#invite=([\w-]+)/);
    if (mode === "api" && inv) {
      showSetPassword(inv[1]);
      return;
    }
    if (mode === "api" && S.needLogin && !ROLE_VIEWS.customer.includes(location.hash.slice(1))) showLogin();
    if (mode === "api" && !S.needLogin) state.view = location.hash.slice(1) || (ROLE_VIEWS[role()] || ["home"])[0];
    route();
  })();
}
