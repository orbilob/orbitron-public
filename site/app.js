/* ORBITRON — the public page, its one script.
 *
 * Five jobs and nothing else:
 *   1. the views — #home, #reports, #project, #verify, one at a time;
 *   2. the language — English is the page's own text, Bulgarian comes from i18n/bg.json;
 *   3. the report and the counts — from data/*.json, which the build copies from the root;
 *   4. the envelopes — read from /orbitron-seals/ on the same address and checked HERE,
 *      in the reader's browser;
 *   5. the sky — a field of stars, drawn once.
 *
 * No framework, no third-party request, no cookie. The choice of language is kept in the
 * reader's own browser when it allows it.
 */
(function () {
  "use strict";

  const LANGS = ["en", "bg"];
  const STORE = "orbitron.lang";
  const SEALS = "/orbitron-seals/";          // the public repository of the seals, same address
  const NO_SEAL = "0".repeat(64);
  const PICKS = 40;                          // this many envelopes at a time
  const MONTHS = {
    en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    bg: ["януари", "февруари", "март", "април", "май", "юни", "юли", "август", "септември", "октомври", "ноември", "декември"],
  };
  const NAMES = { digicert: "DigiCert", freetsa: "FreeTSA" };
  const WHY = { target: "why.target", stop: "why.stop", "time limit": "why.time", "closed by hand": "why.hand" };

  const $ = (id) => document.getElementById(id);
  const all = (query) => Array.from(document.querySelectorAll(query));

  const add = (parent, tag, text, cls) => {
    const node = document.createElement(tag);
    if (text !== undefined && text !== null) { node.textContent = text; }
    if (cls) { node.className = cls; }
    parent.append(node);
    return node;
  };

  // ---------------------------------------------------------------- language

  const PLACES = [["i18n", null], ["i18nContent", "content"], ["i18nAlt", "alt"], ["i18nAria", "aria-label"]];
  const ATTR = { i18n: "data-i18n", i18nContent: "data-i18n-content", i18nAlt: "data-i18n-alt", i18nAria: "data-i18n-aria" };
  const english = {};
  let bulgarian = null;
  let current = "en";

  const collectEnglish = () => PLACES.forEach(([name, attr]) => all(`[${ATTR[name]}]`).forEach((node) => {
    english[node.dataset[name]] = attr ? node.getAttribute(attr) : node.textContent;
  }));

  /** The text of a key in the current language, with its {fields} filled in. */
  const t = (key, fields) => {
    const text = (current === "bg" && bulgarian && bulgarian[key]) || english[key] || key;
    return fields ? text.replace(/\{(\w+)\}/g, (whole, name) => (name in fields ? String(fields[name]) : whole)) : text;
  };

  const applyText = () => {
    PLACES.forEach(([name, attr]) => all(`[${ATTR[name]}]`).forEach((node) => {
      const text = t(node.dataset[name]);
      if (attr) { node.setAttribute(attr, text); } else { node.textContent = text; }
    }));
    document.documentElement.lang = current;
    LANGS.forEach((lang) => $(lang).setAttribute("aria-pressed", String(lang === current)));
  };

  const setLang = async (lang, save) => {
    if (lang === "bg" && !bulgarian) {
      try { bulgarian = await readJson("i18n/bg.json"); } catch (e) { lang = "en"; }   // never a blank page
    }
    current = lang;
    applyText();
    draw();
    if (save) { try { localStorage.setItem(STORE, lang); } catch (e) { /* a private window forgets it */ } }
  };

  /** English on every device, unless the reader chose otherwise (vault, D20). */
  const chosenLang = () => {
    const asked = new URLSearchParams(location.search).get("lang");
    if (LANGS.includes(asked)) { return asked; }
    try { if (localStorage.getItem(STORE) === "bg") { return "bg"; } } catch (e) { /* no storage */ }
    return "en";
  };

  const nice = (iso) => {
    const [year, month, day] = iso.slice(0, 10).split("-").map(Number);
    return `${day} ${MONTHS[current][month - 1]} ${year}`;
  };

  // ---------------------------------------------------------------- reading

  const readText = async (address) => {
    const answer = await fetch(address, { cache: "no-cache" });
    if (!answer.ok) { throw new Error(`${address}: ${answer.status}`); }
    return answer.text();
  };
  const readJson = async (address) => JSON.parse(await readText(address));
  const readLines = async (address) => (await readText(address)).split("\n").filter(Boolean).map((line) => JSON.parse(line));

  // ---------------------------------------------------------------- the report

  let days = null;           // newest first; null while loading, [] when unreadable
  let day = 0;

  const drawDay = () => {
    if (!days) { return; }
    const card = days[day];
    $("older").disabled = day >= days.length - 1;
    $("newer").disabled = day === 0;
    $("words").textContent = "";
    $("ev").textContent = "";
    if (!card) { add($("words"), "p", t("report.unread")); return; }
    $("latest").textContent = t("report.latest", { date: nice(days[0].day) });
    $("date").textContent = nice(card.day);
    $("no").textContent = t("report.no", { n: card.edition });
    // three sentences to a paragraph, so that a day reads on a phone
    const sentences = card.words[current].replace(/([.!?]) (?=[A-ZА-Я])/g, "$1\n").split("\n");
    for (let i = 0; i < sentences.length; i += 3) { add($("words"), "p", sentences.slice(i, i + 3).join(" ")); }
    add($("ev"), "b", t("report.events"));
    if (!card.events.length) { add($("ev"), "span", t("report.none"), "dim"); }
    card.events.forEach((e) => add($("ev"), "span", `${e.time} · ${e.country} · ${e.name}`, "dim"));
  };

  const TABS = ["day", "week", "month"];
  const showTab = (name) => TABS.forEach((tab) => {
    $(`p-${tab}`).hidden = tab !== name;
    $(`r-${tab}`).setAttribute("aria-selected", String(tab === name));
  });

  // ---------------------------------------------------------------- the counts

  let board = null;

  const drawBoard = () => {
    const line = document.querySelector('[data-i18n="project.counted"]');
    if (!board) { line.hidden = true; return; }
    line.hidden = false;
    line.textContent = t("project.counted", { date: nice(board.generated) });
    const most = Math.max(...all("[data-board]").map((node) => board[node.dataset.board]));
    all("[data-board]").forEach((node) => { node.textContent = board[node.dataset.board]; });
    all("[data-bar]").forEach((node) => { node.style.width = `${Math.max(3, board[node.dataset.bar] / most * 100)}%`; });
  };

  // ---------------------------------------------------------------- the envelopes

  let envelopes = null;      // newest first: {n, prev, seal, written, stamps, opened}
  let sealState = ["seal.loading"];
  let picked = 0;
  let picks = PICKS;

  const sha256 = async (text) => {
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.from(new Uint8Array(bytes)).map((b) => b.toString(16).padStart(2, "0")).join("");
  };

  /** The number of the first envelope that does not hold, or 0 — the same check as check.py. */
  const firstBroken = async (seals, opened) => {
    let before = NO_SEAL;
    for (let i = 0; i < seals.length; i += 1) {
      if (seals[i].n !== i + 1 || seals[i].prev !== before) { return i + 1; }
      before = seals[i].seal;
    }
    const seen = new Set();
    for (const row of opened) {
      const own = seals[row.n - 1];
      if (!own || seen.has(row.n) || await sha256(row.text) !== own.seal) { return row.n; }
      const inside = JSON.parse(row.text);
      if (inside.n !== row.n || inside.prev !== own.prev) { return row.n; }
      seen.add(row.n);
    }
    return 0;
  };

  const loadSeals = async () => {
    let seals, stamps, opened;
    try {
      [seals, stamps, opened] = await Promise.all(["seals", "witness", "opened"].map((name) => readLines(`${SEALS}${name}.jsonl`)));
    } catch (e) { sealState = ["seal.unread"]; return; }
    if (!seals.length) { sealState = ["seal.empty"]; return; }
    envelopes = seals.map((s) => ({
      ...s, stamps: stamps.filter((w) => w.n === s.n), opened: opened.find((o) => o.n === s.n),
    })).reverse();
    picked = Math.max(0, envelopes.findIndex((e) => e.opened));
    picks = Math.max(PICKS, picked + 1);
    try {
      const broken = await firstBroken(seals, opened);
      sealState = broken ? ["seal.broken", { n: broken }, true] : ["seal.whole", { sealed: seals.length, opened: opened.length }];
    } catch (e) { sealState = ["seal.cannot", null, true]; }
  };

  const signed = (r) => (typeof r === "number" ? `${r > 0 ? "+" : ""}${r.toFixed(2).replace("-", "−")} R` : "—");
  const price = (v) => v.toLocaleString("en-US").replace(/,/g, " ");
  const moment = (iso) => `${nice(iso)}, ${iso.slice(11, 16)}`;

  const clearResult = () => {
    $("res").textContent = "";
    $("res").className = "";
    $("h2w").hidden = true;
  };

  const drawPicks = () => {
    $("pick").textContent = "";
    envelopes.slice(0, picks).forEach((envelope, i) => {
      const button = add($("pick"), "button", t("seal.n", { n: envelope.n }));
      button.setAttribute("aria-pressed", String(i === picked));
      const r = envelope.opened && envelope.opened.result_r;
      const small = add(button, "small", envelope.opened ? signed(r) : t("seal.closed"));
      small.style.color = !envelope.opened || typeof r !== "number" ? "var(--dim)" : r > 0 ? "var(--green)" : "var(--red)";
      button.onclick = () => { picked = i; clearResult(); drawSeals(); };
    });
    if (envelopes.length > picks) {
      add($("pick"), "button", t("seal.more")).onclick = () => { picks += PICKS; drawSeals(); };
    }
  };

  const drawOpened = (envelope) => {
    const end = envelope.opened;
    const trade = JSON.parse(end.text);
    $("e-t").textContent = t(trade.side === "long" ? "seal.long" : "seal.short", { n: envelope.n });
    const sameDay = trade.opened.slice(0, 10) === end.closed.slice(0, 10);
    $("e-s").textContent = t("seal.times", { opened: moment(trade.opened), closed: sameDay ? end.closed.slice(11, 16) : moment(end.closed) });
    [["seal.entry", price(trade.entry)], ["seal.exit", price(end.exit)], ["seal.stop", price(trade.stop)],
      ["seal.target", price(trade.target)], ["seal.ended", WHY[end.why] ? t(WHY[end.why]) : end.why],
      ["seal.result", signed(end.result_r)]].forEach(([key, value]) => {
      const cell = add($("facts"), "div");
      add(cell, "span", t(key));
      add(cell, "b", value);
    });
    $("raw").textContent = end.text;
    const from = Date.parse(trade.opened) / 1000 - 300;
    const to = Date.parse(end.closed) / 1000 + 300;
    $("candles").href = `https://futures.kraken.com/api/charts/v1/trade/PF_XBTUSD/1m?from=${from}&to=${to}`;
  };

  const drawSeals = () => {
    const [key, fields, bad] = sealState;
    $("state").textContent = t(key, fields);
    $("state").classList.toggle("bad", Boolean(bad));
    $("env").hidden = !envelopes;
    if (!envelopes) { return; }
    drawPicks();
    const envelope = envelopes[picked];
    $("facts").textContent = "";
    ["act", "candles", "inside"].forEach((id) => { $(id).hidden = !envelope.opened; });
    $("h1").textContent = envelope.seal;
    $("stamps").textContent = envelope.stamps.length ? t("seal.stamps", {
      who: envelope.stamps.map((w) => `${NAMES[w.by] || w.by} ${w.time.slice(11, 19)}`).join(" · "),
    }) : "";
    if (envelope.opened) { drawOpened(envelope); return; }
    $("e-t").textContent = t("seal.title", { n: envelope.n });
    $("e-s").textContent = t("seal.written", { time: moment(envelope.written) });
    add($("facts"), "p", t("seal.wait"), "wide");
  };

  /** Hash the text again, as it is or with the entry made 100 dollars better, and compare. */
  const checkOne = async (cheat) => {
    const envelope = envelopes[picked];
    const trade = JSON.parse(envelope.opened.text);
    let text = envelope.opened.text;
    if (cheat) {
      const better = trade.entry + (trade.side === "long" ? -100 : 100);
      text = text.replace(/"entry":[\d.]+/, `"entry":${better.toFixed(1)}`);
    }
    let hash;
    try { hash = await sha256(text); } catch (e) {
      $("res").className = "bad";
      $("res").textContent = t("seal.cannot");
      return;
    }
    if (envelope !== envelopes[picked]) { return; }     // another one was picked meanwhile
    const same = hash === envelope.seal;
    $("res").className = same ? "ok" : "bad";
    $("res").textContent = t(same ? "seal.fits" : cheat ? "seal.cheated" : "seal.wrong");
    $("h2w").hidden = false;
    $("h2").textContent = "";
    Array.from(hash).forEach((c, i) => { if (c === envelope.seal[i]) { $("h2").append(c); } else { add($("h2"), "u", c); } });
  };

  // ---------------------------------------------------------------- the views

  const VIEWS = ["home", "reports", "project", "verify"];
  // addresses of the page before 2026-12-27, so that a shared link still lands
  const OLD = { report: "reports", idea: "project", archive: "project", build: "project", chain: "project", method: "project", disclaimer: "project" };

  const route = () => {
    const asked = location.hash.slice(1);
    const view = VIEWS.includes(asked) ? asked : OLD[asked] || "home";
    VIEWS.forEach((name) => $(`v-${name}`).classList.toggle("on", name === view));
    all("nav.tabs a").forEach((link) => {
      if (link.hash === `#${view}`) { link.setAttribute("aria-current", "page"); } else { link.removeAttribute("aria-current"); }
    });
    scrollTo(0, 0);
  };

  // ---------------------------------------------------------------- the sky

  const sky = () => {
    const canvas = $("sky");
    const pen = canvas.getContext("2d");
    if (!pen) { return; }
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = canvas.width = innerWidth * dpr;
    const h = canvas.height = innerHeight * dpr;
    let seed = 20260910;                      // the same sky every time
    const random = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    const glow = pen.createRadialGradient(w * 0.8, 0, 0, w * 0.8, 0, w);
    glow.addColorStop(0, "#12304a88");
    glow.addColorStop(1, "#0000");
    pen.fillStyle = glow;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = "#fff";
    for (let i = 0; i < 150; i += 1) {
      pen.globalAlpha = 0.2 + random() * 0.6;
      const size = (random() > 0.92 ? 1.5 : 0.8) * dpr;
      pen.fillRect(random() * w, random() * h, size, size);
    }
  };

  // ---------------------------------------------------------------- start

  const draw = () => { drawDay(); drawBoard(); clearResult(); drawSeals(); };

  const loadFollow = async () => {
    const site = await readJson("data/site.json");
    site.follow.forEach((link) => { $("follow").append(" "); add($("follow"), "a", link.name).href = link.url; });
    $("follow").hidden = !site.follow.length;
  };

  collectEnglish();
  addEventListener("hashchange", route);
  route();
  showTab("day");
  TABS.forEach((tab) => { $(`r-${tab}`).onclick = () => showTab(tab); });
  $("older").onclick = () => { day += 1; drawDay(); };
  $("newer").onclick = () => { day -= 1; drawDay(); };
  $("go").onclick = () => checkOne(false);
  $("cheat").onclick = () => checkOne(true);
  LANGS.forEach((lang) => { $(lang).onclick = () => setLang(lang, true); });
  sky();
  let width = innerWidth;                     // a phone's address bar changes only the height
  addEventListener("resize", () => { if (innerWidth !== width) { width = innerWidth; sky(); } });

  setLang(chosenLang(), false);
  // each part stands alone: one that cannot be read does not empty the others
  readJson("data/days.json").then((json) => { days = json.days; }, () => { days = []; }).then(drawDay);
  readJson("data/board.json").then((json) => { board = json; }, () => {}).then(drawBoard);
  loadSeals().then(drawSeals);
  loadFollow().catch(() => {});
}());
