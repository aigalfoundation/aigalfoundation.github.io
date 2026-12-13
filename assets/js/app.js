/* =========================================================================
   AIGAL website engine
   -------------------------------------------------------------------------
   This file reads the content files in /content and builds every page.
   You should not need to edit it to change text, add pages, projects,
   publications, people or menu items — see README.md.
   ========================================================================= */
(function () {
  "use strict";

  const ICONS = "assets/img/icons.svg";
  const cache = {};
  const state = { site: null, nav: null, collections: null };
  const afterRender = [];
  const later = (fn) => afterRender.push(fn); // runs once the page HTML is on screen

  /* ---------- Small helpers ---------- */
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const icon = (name, cls = "icon") => name ? `<svg class="${cls}" aria-hidden="true" focusable="false"><use href="${ICONS}#i-${esc(name)}"></use></svg>` : "";
  const md = (s) => (window.marked ? window.marked.parse(String(s || "")) : `<p>${esc(s)}</p>`);
  const mdi = (s) => (window.marked ? window.marked.parseInline(String(s || "")) : esc(s));
  const qs = (k) => new URLSearchParams(location.search).get(k);
  const asArray = (v) => (v == null || v === "" ? [] : Array.isArray(v) ? v : [v]);
  const initials = (name) => String(name || "?").replace(/^(Dr|Prof|Mr|Ms|Mrs)\.?\s+/i, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

  function fmtDate(v, style) {
    if (!v) return "";
    const s = String(v);
    if (/^\d{4}$/.test(s)) return s;
    const parts = s.split("-").map(Number);
    if (parts.length === 2) return new Date(parts[0], parts[1] - 1, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    if (isNaN(d)) return s;
    return d.toLocaleDateString("en-IN", style === "short" ? { day: "numeric", month: "short", year: "numeric" } : { day: "numeric", month: "long", year: "numeric" });
  }

  async function getJSON(path) {
    if (!cache[path]) {
      cache[path] = fetch(path, { cache: "no-cache" }).then((r) => {
        if (!r.ok) throw new Error(`Could not load ${path} (${r.status})`);
        return r.json();
      });
    }
    return cache[path];
  }
  async function getText(path) {
    try {
      const r = await fetch(path, { cache: "no-cache" });
      return r.ok ? await r.text() : null;
    } catch (e) { return null; }
  }

  /* ---------- Theme (light / dark) ---------- */
  function currentTheme() { return document.documentElement.getAttribute("data-theme") || "light"; }
  function setTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    try { localStorage.setItem("aigal-theme", t); } catch (e) { /* storage unavailable */ }
    document.querySelectorAll(".theme-toggle").forEach((b) => b.setAttribute("aria-label", t === "dark" ? "Switch to light mode" : "Switch to dark mode"));
  }

  /* ---------- Collections ---------- */
  async function loadCollection(name) {
    const def = state.collections[name];
    if (!def) throw new Error(`Unknown collection "${name}" — add it to content/collections.json`);
    const data = await getJSON(def.index);
    const items = (Array.isArray(data) ? data : data.items || []).filter((i) => !i.hidden);
    return { def, data, items };
  }
  function itemUrl(collection, item) {
    if (item.url) return item.url;
    return `item.html?c=${encodeURIComponent(collection)}&id=${encodeURIComponent(item.id)}`;
  }
  function sortItems(items, sort) {
    if (!sort) return items;
    const desc = sort.startsWith("-");
    const key = sort.replace(/^-/, "");
    return [...items].sort((a, b) => {
      const x = a[key] ?? "", y = b[key] ?? "";
      const r = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y));
      return desc ? -r : r;
    });
  }
  function matchesWhere(item, where) {
    if (!where) return true;
    return Object.entries(where).every(([k, v]) => {
      const vals = asArray(item[k]).map(String);
      return asArray(v).some((x) => vals.includes(String(x)));
    });
  }
  async function refTitle(refCollection, id) {
    try {
      const { items } = await loadCollection(refCollection);
      const it = items.find((i) => i.id === id);
      return it ? { title: it.title, url: itemUrl(refCollection, it) } : { title: id };
    } catch (e) { return { title: id }; }
  }
  function fieldValue(item, key) {
    if (key === "year") return item.date ? String(item.date).slice(0, 4) : "";
    return item[key];
  }

  /* ---------- Card renderers ---------- */
  const R = {};
  R.rows = (c, items) => `<ul class="rows ${items.length > 3 ? "rows--two" : ""}">${items.map((it) => `
    <li class="row"><a href="${esc(itemUrl(c, it))}">
      <span class="row-icon">${icon(it.icon || "globe")}</span>
      <span><h3>${esc(it.title)}</h3><p>${mdi(it.summary)}</p></span>
      <span class="row-go">${icon("chevron")}</span>
    </a></li>`).join("")}</ul>`;

  R.covers = (c, items, opts = {}) => `<div class="covers ${opts.featured ? "covers--featured" : ""}">${items.map((it) => `
    <a class="cover" href="${esc(itemUrl(c, it))}">
      <div class="cover-img">${it.image ? `<img src="${esc(it.image)}" alt="${esc(it.imageAlt || "")}" loading="lazy">` : ""}</div>
      <div class="cover-meta">${it.status ? `<span class="badge" data-status="${esc(it.status)}">${esc(it.status)}</span>` : ""}${it.domainLabel ? `<span>${esc(it.domainLabel)}</span>` : ""}</div>
      <h3>${esc(it.title)}</h3>
      <p>${mdi(it.summary)}</p>
    </a>`).join("")}</div>`;

  R.entries = (c, items) => `<ul class="entries">${items.map((it) => `
    <li class="entry"><a href="${esc(itemUrl(c, it))}">
      <span class="entry-date">${esc(fmtDate(it.date, "short"))}${it.type ? `<span class="entry-type">${esc(it.type)}</span>` : ""}</span>
      <span><h3>${esc(it.title)}</h3><p>${mdi(it.summary)}</p>${it.authors ? `<p class="entry-authors">${esc(asArray(it.authors).join(", "))}</p>` : ""}</span>
    </a></li>`).join("")}</ul>`;

  R.tiles = (c, items) => `<div class="tiles">${items.map((it) => `
    <a class="tile" href="${esc(itemUrl(c, it))}">
      <div class="tile-top">${icon(it.icon || "data")}${it.status ? `<span class="badge" data-status="${esc(it.status)}">${esc(it.status)}</span>` : ""}</div>
      <h3>${esc(it.title)}</h3>
      <p>${mdi(it.summary)}</p>
      ${it.kind ? `<span class="tile-kind">${esc(it.kind)}</span>` : ""}
    </a>`).join("")}</div>`;

  R.people = (c, items) => `<div class="people">${items.map((p) => `
    <a class="person" href="${esc(itemUrl(c, p))}">
      <div class="avatar">${p.photo ? `<img src="${esc(p.photo)}" alt="" loading="lazy">` : `<span class="avatar-initials" aria-hidden="true">${esc(initials(p.title))}</span>`}</div>
      <h4>${esc(p.title)}</h4>
      <span class="person-role">${esc(p.role || "")}</span>
    </a>`).join("")}</div>`;

  function renderItems(layout, c, items, opts) {
    const fn = R[layout] || R.rows;
    return fn(c, items, opts);
  }

  async function decorate(c, items) {
    // Adds human-readable labels for reference fields (e.g. research domain on projects)
    const def = state.collections[c];
    const refField = (def.meta || []).find((m) => m.ref && m.key === "domain");
    if (!refField) return items;
    const { items: refs } = await loadCollection(refField.ref);
    return items.map((it) => {
      const r = refs.find((x) => x.id === asArray(it.domain)[0]);
      return { ...it, domainLabel: r ? r.title : "" };
    });
  }

  /* ---------- Blocks ---------- */
  const B = {};

  B.hero = (b) => `
    <section class="hero" data-hero>
      <div class="hero-media"><img src="${esc(b.image)}" alt="${esc(b.imageAlt || "")}" fetchpriority="high"></div>
      <div class="hero-scan" aria-hidden="true"></div>
      <div class="wrap hero-inner">
        ${b.tagline ? `<p class="hero-tagline">${esc(b.tagline)}</p>` : ""}
        <h1>${esc(b.title)}</h1>
        ${b.text ? `<p class="hero-lede">${mdi(b.text)}</p>` : ""}
        <div class="hero-foot">
          ${buttons(b.buttons, true)}
          ${b.caption ? `<p class="hero-caption"><strong>${esc(b.caption.title || "")}</strong>${esc(b.caption.text || "")}</p>` : ""}
        </div>
      </div>
    </section>`;

  B["page-header"] = (b, page) => `
    <header class="page-header"><div class="wrap">
      ${b.breadcrumb !== false ? `<ol class="breadcrumb"><li><a href="index.html">${esc(state.site.shortName || "Home")}</a></li>${(b.parent ? [b.parent] : []).map((p) => `<li><a href="${esc(p.url)}">${esc(p.title)}</a></li>`).join("")}<li aria-current="page">${esc(b.title || page.title)}</li></ol>` : ""}
      <h1>${esc(b.title || page.title)}</h1>
      ${b.intro || page.intro ? `<p class="intro">${mdi(b.intro || page.intro)}</p>` : ""}
    </div></header>`;

  function sectionHead(b, split) {
    if (!b.title && !b.intro) return "";
    return `<div class="section-head ${split ? "section-head--split" : ""}">${b.title ? `<h2 id="${esc(b.anchor || "")}">${esc(b.title)}</h2>` : ""}${b.intro ? `<p>${mdi(b.intro)}</p>` : ""}</div>`;
  }
  function sectionWrap(b, inner, extraClass = "") {
    return `<section class="section ${b.tint ? "section--tint" : ""} ${extraClass}" ${b.anchor ? `id="${esc(b.anchor)}"` : ""}><div class="wrap">${inner}</div></section>`;
  }
  function buttons(list, onDark) {
    if (!list || !list.length) return "";
    return `<div class="btn-row">${list.map((x, i) => {
      const style = x.style || (i === 0 ? "primary" : "ghost");
      const cls = onDark ? (style === "primary" ? "btn--light" : "btn--outline-light") : `btn--${style}`;
      return `<a class="btn ${cls}" href="${esc(x.url)}">${x.icon ? icon(x.icon) : ""}${esc(x.label)}</a>`;
    }).join("")}</div>`;
  }

  B.prose = async (b) => {
    const body = b.file ? await getText(b.file) : b.text;
    const content = `<div class="prose">${md(body || "")}</div>`;
    if (b.title && b.layout === "split") {
      return sectionWrap(b, `<div class="split"><div><h2>${esc(b.title)}</h2></div><div>${content}</div></div>`);
    }
    if (b.image) {
      return sectionWrap(b, `<div class="split ${b.imageSide === "right" ? "split--reverse" : ""}">
        ${b.imageSide === "right" ? "" : `<div class="split-media"><img src="${esc(b.image)}" alt="${esc(b.imageAlt || "")}" loading="lazy"></div>`}
        <div>${b.title ? `<h2 style="position:static">${esc(b.title)}</h2>` : ""}${content}</div>
        ${b.imageSide === "right" ? `<div class="split-media"><img src="${esc(b.image)}" alt="${esc(b.imageAlt || "")}" loading="lazy"></div>` : ""}
      </div>`);
    }
    return sectionWrap(b, sectionHead(b) + content);
  };

  B.statement = async (b) => {
    const aside = b.file ? await getText(b.file) : b.aside;
    return sectionWrap(b, `<div class="statement-grid"><div><p class="statement">${mdi(b.text)}</p>${b.by ? `<p class="statement-by">${esc(b.by)}</p>` : ""}</div>${aside ? `<div class="prose">${md(aside)}</div>` : ""}</div>`);
  };

  B.pillars = (b) => sectionWrap(b, sectionHead(b) + `<div class="pillars" style="--cols:${Math.min(b.items.length, 3)}">${b.items.map((p) => `
    <div class="pillar"><h3>${icon(p.icon)}${esc(p.title)}</h3><p>${mdi(p.text)}</p></div>`).join("")}</div>`);

  B.features = (b) => sectionWrap(b, sectionHead(b, true) + `<ul class="rows ${b.items.length > 3 ? "rows--two" : ""}">${b.items.map((it) => {
    const inner = `<span class="row-icon">${icon(it.icon || "globe")}</span><span><h3>${esc(it.title)}${it.status ? ` <span class="badge" data-status="${esc(it.status)}">${esc(it.status)}</span>` : ""}</h3><p>${mdi(it.text)}</p></span>${it.url ? `<span class="row-go">${icon("chevron")}</span>` : "<span></span>"}`;
    return `<li class="row">${it.url ? `<a href="${esc(it.url)}">${inner}</a>` : `<div>${inner}</div>`}</li>`;
  }).join("")}</ul>` + (b.more ? `<div class="section-foot"><a class="text-link" href="${esc(b.more.url)}">${esc(b.more.label)}${icon("chevron")}</a></div>` : ""));

  B.steps = (b) => sectionWrap(b, sectionHead(b) + `<ol class="steps" style="--cols:${Math.min(b.items.length, 4)}">${b.items.map((s) => `
    <li class="step"><h3>${esc(s.title)}</h3><p>${mdi(s.text)}</p></li>`).join("")}</ol>`);

  B.collection = async (b) => {
    const { def, data, items: all } = await loadCollection(b.collection);
    let items = all.filter((i) => matchesWhere(i, b.where));
    items = sortItems(items, b.sort || def.sort);
    if (b.limit) items = items.slice(0, b.limit);
    items = await decorate(b.collection, items);
    const layout = b.layout || def.layout || "rows";
    const more = b.more ? `<div class="section-foot"><a class="text-link" href="${esc(b.more.url)}">${esc(b.more.label)}${icon("chevron")}</a></div>` : "";

    // People grouped by role group (team page)
    if (b.groupBy) {
      const groups = (data.groups || []).filter((g) => !b.groups || b.groups.includes(g.id));
      const html = groups.map((g) => {
        const members = items.filter((p) => p[b.groupBy] === g.id);
        if (!members.length && b.hideEmpty) return "";
        return `<div class="group"><div class="group-head"><h3>${esc(g.title)}</h3>${g.text ? `<p>${mdi(g.text)}</p>` : ""}</div>
          ${members.length ? renderItems(layout, b.collection, members) : `<p class="empty-group">${esc(g.empty || "To be announced.")}</p>`}</div>`;
      }).join("");
      return sectionWrap(b, sectionHead(b, true) + html + more);
    }

    if (!b.filters) {
      if (!items.length) return sectionWrap(b, sectionHead(b, true) + `<div class="empty-state">${esc(b.empty || "Nothing here yet.")}</div>`);
      return sectionWrap(b, sectionHead(b, true) + renderItems(layout, b.collection, items, { featured: b.featured }) + more);
    }

    // Filterable listing
    const uid = "f" + Math.random().toString(36).slice(2, 8);
    const filterDefs = def.filters || [];
    const options = {};
    for (const f of filterDefs) {
      const vals = new Set();
      items.forEach((i) => asArray(fieldValue(i, f.key)).forEach((v) => v && vals.add(String(v))));
      let list = [...vals].sort();
      if (f.key === "year") list.reverse();
      if (f.ref) {
        const { items: refs } = await loadCollection(f.ref);
        list = list.map((v) => ({ v, label: (refs.find((r) => r.id === v) || {}).title || v }));
      } else list = list.map((v) => ({ v, label: v }));
      options[f.key] = list;
    }
    const controls = `<form class="filters" id="${uid}" role="search" onsubmit="return false">
      ${b.search !== false ? `<label class="grow">Search<input type="search" name="q" placeholder="Title, keyword or author"></label>` : ""}
      ${filterDefs.map((f) => `<label>${esc(f.label)}<select name="${esc(f.key)}"><option value="">All</option>${options[f.key].map((o) => `<option value="${esc(o.v)}">${esc(o.label)}</option>`).join("")}</select></label>`).join("")}
    </form><p class="filter-count" id="${uid}-count" aria-live="polite"></p><div id="${uid}-list"></div>`;

    later(() => {
      const form = document.getElementById(uid);
      const list = document.getElementById(uid + "-list");
      const count = document.getElementById(uid + "-count");
      if (!form) return;
      const params = new URLSearchParams(location.search);
      [...form.elements].forEach((el) => { if (el.name && params.get(el.name)) el.value = params.get(el.name); });
      const apply = () => {
        const q = (form.q ? form.q.value : "").trim().toLowerCase();
        const sel = filterDefs.map((f) => [f.key, form[f.key].value]).filter(([, v]) => v);
        const shown = items.filter((it) => {
          if (q) {
            const hay = [it.title, it.summary, asArray(it.tags).join(" "), asArray(it.authors).join(" "), it.type].join(" ").toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return sel.every(([k, v]) => asArray(fieldValue(it, k)).map(String).includes(v));
        });
        count.textContent = `Showing ${shown.length} of ${items.length}`;
        list.innerHTML = shown.length ? renderItems(layout, b.collection, shown) :
          `<div class="empty-state"><p>No ${esc(def.label.toLowerCase())} match these filters.</p><button type="button" class="btn btn--ghost" data-clear>Clear filters</button></div>`;
        const clear = list.querySelector("[data-clear]");
        if (clear) clear.addEventListener("click", () => { form.reset(); apply(); });
      };
      form.addEventListener("input", apply);
      apply();
    });
    return sectionWrap(b, sectionHead(b, true) + controls);
  };

  B.facts = (b) => {
    let items = b.items || [];
    if (b.source === "legal") items = (state.site.legal && state.site.legal.facts) || [];
    return sectionWrap(b, `<div class="split"><div>${b.title ? `<h2>${esc(b.title)}</h2>` : ""}${b.intro ? `<p class="intro" style="color:var(--ink-2)">${mdi(b.intro)}</p>` : ""}</div>
      <div><table class="facts"><tbody>${items.map((f) => `<tr><th scope="row">${esc(f.label)}</th><td>${mdi(f.value)}</td></tr>`).join("")}</tbody></table>${b.note ? `<p class="form-note" style="margin-top:1rem">${mdi(b.note)}</p>` : ""}</div></div>`);
  };

  B.documents = (b) => sectionWrap(b, `<div class="split"><div>${b.title ? `<h2>${esc(b.title)}</h2>` : ""}${b.intro ? `<p style="color:var(--ink-2)">${mdi(b.intro)}</p>` : ""}</div>
    <ul class="docs">${(b.items || []).map((d) => `<li class="doc">${icon("docs")}<div class="doc-body"><strong>${esc(d.title)}</strong><span>${esc([d.year, d.note].filter(Boolean).join(", "))}</span></div>
      ${d.file ? `<a class="btn btn--ghost" href="${esc(d.file)}" download>${icon("download")}Download</a>` : `<span class="doc-pending">${esc(d.pending || "Available soon")}</span>`}</li>`).join("")}</ul></div>`);

  B.faq = (b) => sectionWrap(b, `<div class="split"><div>${b.title ? `<h2>${esc(b.title)}</h2>` : ""}</div><div class="faq">${b.items.map((f) => `
    <details><summary>${esc(f.q)}</summary><div class="prose">${md(f.a)}</div></details>`).join("")}</div></div>`);

  B.cta = (b) => `<section class="cta-band" ${b.anchor ? `id="${esc(b.anchor)}"` : ""}>
    <div class="cta-mark" aria-hidden="true" data-logo></div>
    <div class="wrap"><div><h2>${esc(b.title)}</h2>${b.text ? `<p>${mdi(b.text)}</p>` : ""}</div>${buttons(b.buttons, true)}</div></section>`;

  B.contact = (b) => {
    const c = state.site.contact || {};
    const s = state.site;
    const rows = [
      c.email && `<li>${icon("mail")}<div><strong>Email</strong><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></div></li>`,
      c.phone && `<li>${icon("phone")}<div><strong>Phone</strong><a href="tel:${esc(c.phone.replace(/\s/g, ""))}">${esc(c.phone)}</a></div></li>`,
      c.address && `<li>${icon("location")}<div><strong>Registered office</strong><span>${mdi(c.address)}</span></div></li>`,
    ].filter(Boolean).join("");
    const topics = (b.topics || ["General enquiry"]).map((t) => `<option>${esc(t)}</option>`).join("");
    const uid = "cf" + Math.random().toString(36).slice(2, 7);
    later(() => {
      const form = document.getElementById(uid);
      if (!form) return;
      form.addEventListener("submit", async (e) => {
        const status = form.querySelector(".form-status");
        if (c.formEndpoint) {
          e.preventDefault();
          try {
            const r = await fetch(c.formEndpoint, { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } });
            status.textContent = r.ok ? (b.sentText || "Message sent. We will reply by email.") : "The message could not be sent. Please email us directly.";
            if (r.ok) form.reset();
          } catch (err) { status.textContent = "The message could not be sent. Please email us directly."; }
          return;
        }
        // No form service configured: open the visitor's email app with the message filled in
        e.preventDefault();
        const f = new FormData(form);
        const subject = `[${f.get("topic")}] ${f.get("subject") || "Website enquiry"}`;
        const body = `${f.get("message")}\n\n— ${f.get("name")}${f.get("organisation") ? ", " + f.get("organisation") : ""}\n${f.get("email")}`;
        location.href = `mailto:${c.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
        status.textContent = "Your email app should open with the message ready to send.";
      });
    });
    return sectionWrap(b, `<div class="contact-grid">
      <div>${b.title ? `<h2>${esc(b.title)}</h2>` : ""}${b.intro ? `<p style="color:var(--ink-2);font-family:var(--font-text);font-size:1.15rem">${mdi(b.intro)}</p>` : ""}
        <ul class="contact-list">${rows}</ul>
        ${socialLinks(s, "socials")}
      </div>
      <form class="form" id="${uid}" ${c.formEndpoint ? `action="${esc(c.formEndpoint)}" method="POST"` : ""}>
        <div class="form-row"><label>Your name<input name="name" required autocomplete="name"></label><label>Email address<input type="email" name="email" required autocomplete="email"></label></div>
        <div class="form-row"><label>Organisation (optional)<input name="organisation" autocomplete="organization"></label><label>Topic<select name="topic">${topics}</select></label></div>
        <label>Subject<input name="subject"></label>
        <label>Message<textarea name="message" required></textarea></label>
        <p class="form-note">${mdi(b.formNote || "We use your details only to reply to this message.")}</p>
        <div><button class="btn btn--primary" type="submit">${icon("mail")}Send message</button></div>
        <p class="form-status" role="status"></p>
      </form></div>`);
  };

  B.search = async (b) => {
    const q0 = qs("q") || "";
    const uid = "s" + Math.random().toString(36).slice(2, 7);
    const names = Object.keys(state.collections).filter((k) => state.collections[k].search);
    const sets = await Promise.all(names.map(async (n) => ({ n, ...(await loadCollection(n)) })));
    later(() => {
      const input = document.getElementById(uid);
      const out = document.getElementById(uid + "-out");
      const hl = (text, q) => esc(text).replace(new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "ig"), (m) => `<mark>${m}</mark>`);
      const run = () => {
        const q = input.value.trim();
        history.replaceState(null, "", q ? `?q=${encodeURIComponent(q)}` : location.pathname);
        if (q.length < 2) { out.innerHTML = `<p class="filter-count">Type at least two letters to search projects, research, publications, people and more.</p>`; return; }
        const ql = q.toLowerCase();
        let total = 0;
        const html = sets.map(({ n, def, items }) => {
          const hits = items.filter((it) => [it.title, it.summary, it.role, asArray(it.tags).join(" "), asArray(it.authors).join(" ")].join(" ").toLowerCase().includes(ql));
          total += hits.length;
          if (!hits.length) return "";
          return `<div class="result-group"><h2>${esc(def.label)}</h2><ul class="entries">${hits.map((it) => `
            <li class="entry"><a href="${esc(itemUrl(n, it))}"><span class="entry-date">${esc(def.singular || "")}</span>
            <span><h3>${hl(it.title, q)}</h3><p>${hl(it.summary || it.role || "", q)}</p></span></a></li>`).join("")}</ul></div>`;
        }).join("");
        out.innerHTML = total ? `<p class="filter-count">${total} result${total === 1 ? "" : "s"} for “${esc(q)}”</p>${html}` :
          `<div class="empty-state">No results for “${esc(q)}”. Try a broader word, such as “climate” or “satellite”.</div>`;
      };
      input.value = q0;
      input.addEventListener("input", run);
      run();
      input.focus();
    });
    return sectionWrap(b, `<form class="search-box" role="search" onsubmit="return false"><label class="visually-hidden" for="${uid}">Search this website</label>
      <input id="${uid}" type="search" placeholder="Search this website" autocomplete="off"></form><div id="${uid}-out"></div>`);
  };

  B.notice = (b) => sectionWrap(b, `<div class="empty-state" style="text-align:left">${md(b.text)}</div>`);

  /* ---------- Page loading ---------- */
  async function renderBlocks(blocks, page) {
    const parts = [];
    for (const b of blocks) {
      const fn = B[b.type];
      if (!fn) { console.warn("Unknown block type:", b.type); continue; }
      try { parts.push(await fn(b, page)); } catch (e) { console.error(e); parts.push(sectionWrap({}, `<div class="load-error"><h2>This section could not load</h2><p>${esc(e.message)}</p></div>`)); }
    }
    return parts.join("");
  }

  async function renderPage(id) {
    const page = await getJSON(`content/pages/${id}.json`);
    setMeta(page.title, page.description);
    return renderBlocks(page.blocks || [], page);
  }

  async function renderItem() {
    const c = qs("c"), id = qs("id");
    if (!c || !id || !state.collections[c]) return notFound();
    const { def, items } = await loadCollection(c);
    const it = items.find((i) => i.id === id);
    if (!it) return notFound();
    setMeta(it.title, it.summary);
    const body = await getText(`${def.folder}${id}.md`);
    const crumbs = `<ol class="breadcrumb"><li><a href="index.html">${esc(state.site.shortName || "Home")}</a></li>${def.listPage ? `<li><a href="${esc(def.listPage)}">${esc(def.label)}</a></li>` : ""}<li aria-current="page">${esc(it.title)}</li></ol>`;

    // Meta sidebar
    const metaRows = [];
    for (const m of def.meta || []) {
      let v = fieldValue(it, m.key);
      if (v == null || v === "" || (Array.isArray(v) && !v.length)) continue;
      if (m.ref) {
        const refs = await Promise.all(asArray(v).map((x) => refTitle(m.ref, x)));
        v = refs.map((r) => (r.url ? `<a href="${esc(r.url)}">${esc(r.title)}</a>` : esc(r.title))).join(", ");
      } else if (m.format === "date") v = esc(fmtDate(v));
      else if (m.format === "status") v = `<span class="badge" data-status="${esc(v)}">${esc(v)}</span>`;
      else if (m.format === "email") v = `<a href="mailto:${esc(v)}">${esc(v)}</a>`;
      else v = asArray(v).map((x) => mdi(x)).join(", ");
      metaRows.push(`<dt>${esc(m.label)}</dt><dd>${v}</dd>`);
    }
    const links = asArray(it.links).map((l) => `<li><a class="text-link" href="${esc(l.url)}" ${/^https?:/.test(l.url) ? 'target="_blank" rel="noopener"' : ""}>${icon(l.icon || (/\.pdf$/i.test(l.url) ? "download" : "external"))}${esc(l.label)}</a></li>`).join("");
    const tags = asArray(it.tags).length ? `<div class="tags" style="margin-top:1.25rem">${asArray(it.tags).map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div>` : "";
    const aside = `<aside class="meta-card" aria-label="Details">${metaRows.length ? `<dl>${metaRows.join("")}</dl>` : ""}${links ? `<ul class="link-list">${links}</ul>` : ""}${tags}
      ${it.cta ? `<a class="btn btn--primary" href="${esc(it.cta.url)}">${esc(it.cta.label)}</a>` : ""}</aside>`;

    // Related items from other collections
    let related = "";
    for (const rel of def.related || []) {
      const { items: others } = await loadCollection(rel.collection);
      let hits = others.filter((o) => asArray(o[rel.key]).includes(it.id));
      if (!hits.length) continue;
      hits = await decorate(rel.collection, sortItems(hits, state.collections[rel.collection].sort));
      related += `<div class="related"><h2>${esc(rel.title)}</h2>${renderItems(rel.layout || state.collections[rel.collection].layout, rel.collection, hits)}</div>`;
    }

    const isPerson = def.layout === "people";
    const header = isPerson ? `
      <header class="page-header"><div class="wrap">${crumbs}<div class="person-hero">
        <div class="avatar">${it.photo ? `<img src="${esc(it.photo)}" alt="Portrait of ${esc(it.title)}">` : `<span class="avatar-initials" aria-hidden="true">${esc(initials(it.title))}</span>`}</div>
        <div><h1>${esc(it.title)}</h1><p class="intro">${esc(it.role || "")}</p></div></div></div></header>` : `
      <header class="page-header"><div class="wrap">${crumbs}
        ${it.type || it.status ? `<div class="cover-meta" style="margin-bottom:1rem">${it.type ? `<span class="badge">${esc(it.type)}</span>` : ""}${it.status && !def.meta?.some((m) => m.key === "status") ? `<span class="badge" data-status="${esc(it.status)}">${esc(it.status)}</span>` : ""}</div>` : ""}
        <h1>${esc(it.title)}</h1>${it.summary ? `<p class="intro">${mdi(it.summary)}</p>` : ""}</div></header>`;

    return `${header}<section class="section"><div class="wrap"><div class="detail"><div>
      ${it.image && !isPerson ? `<div class="detail-cover"><img src="${esc(it.image)}" alt="${esc(it.imageAlt || "")}"></div>` : ""}
      <div class="prose">${body ? md(body) : `<p>${mdi(it.summary || "")}</p>`}</div>${related}</div>${aside}</div></div></section>`;
  }

  function notFound() {
    setMeta("Page not found");
    return `<header class="page-header"><div class="wrap"><h1>We could not find that page</h1>
      <p class="intro">The link may be out of date, or the page may have moved. Try the search, or start again from the home page.</p>
      <div class="btn-row" style="margin-top:2rem"><a class="btn btn--primary" href="index.html">Go to the home page</a><a class="btn btn--ghost" href="search.html">Search the website</a></div></div></header>`;
  }

  function setMeta(title, description) {
    const s = state.site;
    document.title = title && title !== s.name ? `${title} | ${s.name}` : `${s.name} | ${s.tagline}`;
    let m = document.querySelector('meta[name="description"]');
    if (!m) { m = document.createElement("meta"); m.name = "description"; document.head.appendChild(m); }
    m.content = String(description || s.description || "").replace(/[*_`#>\[\]]/g, "").slice(0, 160);
  }

  /* ---------- Header & footer ---------- */
  let logoSvg = "";
  async function loadLogo() {
    logoSvg = (await getText("assets/img/logo-mark.svg")) || "";
    // Give each inline copy unique ids so gradients and clip paths work more than once per page
    let n = 0;
    document.querySelectorAll("[data-logo]").forEach((el) => {
      n += 1;
      el.innerHTML = logoSvg.replace(/id="([^"]+)"/g, `id="$1-${n}"`).replace(/url\(#([^)]+)\)/g, `url(#$1-${n})`);
    });
  }
  function brandHtml() {
    const s = state.site;
    return `<a class="brand" href="index.html" aria-label="${esc(s.name)}, home"><span class="brand-mark" data-logo></span>
      <span class="brand-name"><strong>${esc(s.shortName)}</strong><span>${esc(s.nameLine2 || "")}</span></span></a>`;
  }
  function socialLinks(s, cls) {
    const list = (s.social || []).filter((x) => x.url);
    if (!list.length) return "";
    return `<div class="${cls}">${list.map((x) => `<a class="icon-btn" href="${esc(x.url)}" target="_blank" rel="noopener" aria-label="${esc(x.label)}">${icon(x.icon)}</a>`).join("")}</div>`;
  }
  function isCurrent(url) {
    const here = location.pathname.split("/").pop() || "index.html";
    return url === here;
  }

  function renderHeader() {
    const s = state.site, nav = state.nav;
    const items = (nav.main || []).map((n, i) => {
      if (n.children && n.children.length) {
        return `<li><button class="nav-parent" type="button" aria-expanded="false" aria-controls="sub-${i}">${esc(n.title)}</button>
          <ul class="submenu" id="sub-${i}">${n.children.map((c) => `<li><a href="${esc(c.url)}" ${isCurrent(c.url) ? 'aria-current="page"' : ""}>${esc(c.title)}</a></li>`).join("")}</ul></li>`;
      }
      return `<li><a href="${esc(n.url)}" ${isCurrent(n.url) ? 'aria-current="page"' : ""}>${esc(n.title)}</a></li>`;
    }).join("");
    const notice = s.notice && s.notice.enabled ? `<div class="notice-bar">${mdi(s.notice.text)}</div>` : "";
    document.getElementById("site-header").outerHTML = `${notice}<header class="site-header"><div class="wrap header-inner">
      ${brandHtml()}
      <nav class="main-nav" id="main-nav" aria-label="Main"><ul>${items}</ul></nav>
      <div class="header-tools">
        <a class="icon-btn" href="search.html" aria-label="Search">${icon("search")}</a>
        <button class="icon-btn theme-toggle" type="button" aria-label="Switch theme">${icon("sun", "icon i-sun")}${icon("moon", "icon i-moon")}</button>
        <button class="icon-btn menu-toggle" type="button" aria-controls="main-nav" aria-expanded="false" aria-label="Open menu">${icon("menu")}</button>
      </div></div></header>`;

    document.querySelector(".theme-toggle").addEventListener("click", () => setTheme(currentTheme() === "dark" ? "light" : "dark"));
    setTheme(currentTheme());
    const toggle = document.querySelector(".menu-toggle"), navEl = document.getElementById("main-nav");
    toggle.addEventListener("click", () => {
      const open = !navEl.classList.contains("open");
      navEl.classList.toggle("open", open);
      document.body.classList.toggle("menu-open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      toggle.innerHTML = icon(open ? "close" : "menu");
    });
    document.querySelectorAll(".nav-parent").forEach((btn) => btn.addEventListener("click", () => {
      const li = btn.parentElement, open = !li.classList.contains("open");
      document.querySelectorAll(".main-nav li.open").forEach((x) => x.classList.remove("open"));
      li.classList.toggle("open", open);
      btn.setAttribute("aria-expanded", String(open));
    }));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") document.querySelectorAll(".main-nav li.open").forEach((x) => x.classList.remove("open")); });
  }

  function renderFooter() {
    const s = state.site, nav = state.nav;
    const cols = (nav.footer || []).map((col) => `<div class="footer-col"><h2>${esc(col.title)}</h2><ul>${col.links.map((l) => `<li><a href="${esc(l.url)}">${esc(l.title)}</a></li>`).join("")}</ul></div>`).join("");
    const year = new Date().getFullYear();
    document.getElementById("site-footer").outerHTML = `<footer class="site-footer"><div class="wrap">
      <div class="footer-top" style="--cols:${(nav.footer || []).length}">
        <div class="footer-brand">${brandHtml()}<p class="footer-tagline">${esc(s.tagline)}</p>${socialLinks(s, "socials footer-socials")}
          ${s.contact && s.contact.email ? `<p style="margin-top:1rem"><a href="mailto:${esc(s.contact.email)}">${esc(s.contact.email)}</a></p>` : ""}</div>
        ${cols}
      </div>
      <div class="footer-legal"><p>${mdi((s.legal && s.legal.footer) || "")}</p><p>© ${year} ${esc(s.name)}</p></div>
    </div></footer>`;
  }

  /* ---------- Boot ---------- */
  async function boot() {
    const main = document.getElementById("main");
    try {
      [state.site, state.nav, state.collections] = await Promise.all([
        getJSON("content/site.json"), getJSON("content/navigation.json"), getJSON("content/collections.json"),
      ]);
    } catch (e) {
      main.innerHTML = `<div class="wrap load-error"><h2>The website content could not be loaded</h2>
        <p>${location.protocol === "file:" ? "You opened the file directly from your computer. Browsers block this. Open Terminal in the website folder and run <code>python3 -m http.server 8000</code>, then visit <a href=\"http://localhost:8000\">http://localhost:8000</a>." : esc(e.message)}</p></div>`;
      return;
    }
    renderHeader();
    renderFooter();
    const page = document.body.dataset.page || qs("id") || "home";
    let html;
    try {
      html = page === "item" ? await renderItem() : page === "404" ? notFound() : await renderPage(page);
    } catch (e) {
      console.error(e);
      html = /Could not load content\/pages\//.test(e.message) ? notFound() : `<div class="wrap load-error"><h2>This page could not load</h2><p>${esc(e.message)}</p></div>`;
    }
    main.innerHTML = html;
    main.removeAttribute("aria-busy");
    afterRender.splice(0).forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });
    await loadLogo();
    const hero = document.querySelector("[data-hero]");
    if (hero && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      let seen = false;
      try { seen = sessionStorage.getItem("aigal-scan") === "1"; sessionStorage.setItem("aigal-scan", "1"); } catch (e) { /* ignore */ }
      if (!seen) hero.classList.add("is-scanning");
    }
    if (location.hash) { const t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
