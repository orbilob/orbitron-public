/* ORBITRON — the public page, its one script.
 *
 * Five jobs and nothing else:
 *   1. the views — #home, #reports, #project, #verify, one at a time;
 *   2. the language — English is the page's own text, Bulgarian comes from i18n/bg.json;
 *   3. the report and the counts — from data/*.json, which the build copies from the root;
 *   4. the envelopes — read from /orbitron-seals/ on the same address, listed by the day
 *      a trade closed (UTC) and checked HERE, in the reader's browser;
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
  const DAY_MS = 86400000;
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
    $("day-trades").hidden = !tradeDays.some((d) => d.date === card.day);
    $("day-trades").href = `#verify/${card.day}`;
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

  let envelopes = null;      // newest first: {n, prev, seal, written, stamps, opened, trade, fits}
  let tradeDays = [];        // newest first: {date, rows}; date is null for the ones still sealed
  let tradeDay = 0;
  let sealState = ["seal.loading"];
  let picked = null;         // the envelope whose row is open, or null

  const sha256 = async (text) => {
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.from(new Uint8Array(bytes)).map((b) => b.toString(16).padStart(2, "0")).join("");
  };

  const parse = (text) => { try { return JSON.parse(text); } catch (e) { return null; } };

  /** Does the opened text give the seal published at the opening, and the same place in the chain? */
  const fitsSeal = async (envelope) => {
    const { opened, trade } = envelope;
    return await sha256(opened.text) === envelope.seal
      && Boolean(trade) && trade.n === envelope.n && trade.prev === envelope.prev;
  };

  /** The numbers of the envelopes that do not hold — the same check as check.py, for each one. */
  const findBroken = async (seals, opened) => {
    const broken = new Set();
    let before = NO_SEAL;
    seals.forEach((s, i) => {
      if (s.n !== i + 1) { broken.add(i + 1); }
      if (s.prev !== before) { broken.add(s.n); }
      before = s.seal;
    });
    const seen = new Set();
    opened.forEach((o) => {
      if (seen.has(o.n) || !seals.some((s) => s.n === o.n)) { broken.add(o.n); }
      seen.add(o.n);
    });
    for (const envelope of envelopes) {
      if (envelope.opened && !await fitsSeal(envelope)) { broken.add(envelope.n); }
    }
    return broken;
  };

  /** The trades by the day they closed on, every day since the first seal, the empty ones too. */
  const groupByDay = () => {
    const closed = {};
    envelopes.filter((e) => e.opened).forEach((e) => {
      const date = e.opened.closed.slice(0, 10);
      (closed[date] = closed[date] || []).push(e);
    });
    const waiting = envelopes.filter((e) => !e.opened);
    const out = waiting.length ? [{ date: null, rows: waiting }] : [];
    const first = Date.parse(envelopes[envelopes.length - 1].written.slice(0, 10));
    const yesterday = Date.parse(new Date(Date.now() - DAY_MS).toISOString().slice(0, 10));
    const last = Math.max(yesterday, ...Object.keys(closed).map((date) => Date.parse(date)));
    for (let time = last; time >= first; time -= DAY_MS) {
      const date = new Date(time).toISOString().slice(0, 10);
      const rows = (closed[date] || []).sort((x, y) => (x.opened.closed < y.opened.closed ? 1 : -1));
      // "no trades" is said only when no envelope of that day is still waiting to be opened
      if (rows.length || !waiting.some((e) => e.written.slice(0, 10) <= date)) { out.push({ date, rows }); }
    }
    return out;
  };

  /** The day asked for in the address (#verify/2026-12-31), else the newest finished one. */
  const openAskedDay = () => {
    const asked = location.hash.split("/")[1];
    const found = tradeDays.findIndex((d) => d.date && d.date === asked);
    const newest = tradeDays.findIndex((d) => d.date);
    tradeDay = found >= 0 ? found : Math.max(0, newest);
    picked = null;
  };

  const loadSeals = async () => {
    let seals, stamps, opened;
    try {
      [seals, stamps, opened] = await Promise.all(["seals", "witness", "opened"].map((name) => readLines(`${SEALS}${name}.jsonl`)));
    } catch (e) { sealState = ["seal.unread"]; return; }
    if (!seals.length) { sealState = ["seal.empty"]; return; }
    envelopes = seals.map((s) => {
      const end = opened.find((o) => o.n === s.n);
      return { ...s, stamps: stamps.filter((w) => w.n === s.n), opened: end, trade: end ? parse(end.text) : null, fits: null };
    }).reverse();
    tradeDays = groupByDay();
    openAskedDay();
    try {
      const broken = await findBroken(seals, opened);
      envelopes.forEach((e) => { e.fits = !broken.has(e.n); });
      sealState = broken.size ? ["seal.broken", { n: Math.min(...broken) }, true]
        : ["seal.whole", { sealed: seals.length, opened: opened.length }];
    } catch (e) { sealState = ["seal.cannot", null, true]; }
  };

  const signed = (r) => (typeof r === "number" ? `${r > 0 ? "+" : ""}${r.toFixed(2).replace("-", "−")} R` : "—");
  const tone = (r) => (typeof r !== "number" || r === 0 ? "" : r > 0 ? "up" : "down");
  const price = (v) => v.toLocaleString("en-US").replace(/,/g, " ");
  const moment = (iso) => `${nice(iso)}, ${iso.slice(11, 16)}`;
  const reason = (why) => (WHY[why] ? t(WHY[why]) : why);

  const clearResult = () => {
    $("res").textContent = "";
    $("res").className = "";
    $("h2w").hidden = true;
  };

  const drawMark = (node, fits) => {
    node.className = `mark ${fits === null ? "" : fits ? "up" : "down"}`;
    node.textContent = fits === null ? "…" : fits ? "✓" : "✗";
    node.setAttribute("aria-label", t(fits === null ? "seal.mark-wait" : fits ? "seal.mark-fits" : "seal.mark-wrong"));
  };

  /** One trade, one row: who opened it, which way, when, how it ended — and its own check. */
  const drawRow = (envelope) => {
    const item = add($("trades"), "li");
    const row = add(item, "button", null, "row");
    row.setAttribute("aria-expanded", String(envelope === picked));
    const { trade, opened } = envelope;
    const who = add(row, "span", null, "who");
    add(who, "b", trade ? trade.pattern : t("seal.closed"));
    add(who, "span", ` ${t("seal.n", { n: envelope.n })}`, "dim");
    const how = add(row, "span", null, "how");
    if (trade) {
      const earlier = trade.opened.slice(0, 10) !== opened.closed.slice(0, 10);
      const from = earlier ? moment(trade.opened) : trade.opened.slice(11, 16);
      add(how, "span", trade.side === "long" ? "▲ long" : "▼ short", "side");
      how.append(` · ${from} – ${opened.closed.slice(11, 16)} · ${reason(opened.why)}`);
    } else {
      how.textContent = moment(envelope.written);
    }
    if (opened) {
      add(row, "span", signed(opened.result_r), `r ${tone(opened.result_r)}`);
      const mark = add(row, "span", null, "mark");
      mark.setAttribute("role", "img");
      drawMark(mark, envelope.fits);
      envelope.mark = mark;
    }
    row.onclick = () => { picked = envelope === picked ? null : envelope; clearResult(); drawTrades(); };
    if (envelope === picked) { item.append($("env")); drawEnvelope(envelope); }
  };

  const drawTrades = () => {
    const focused = document.activeElement && document.activeElement.classList.contains("row");
    const { date, rows } = tradeDays[tradeDay];
    $("t-older").disabled = tradeDay >= tradeDays.length - 1;
    $("t-newer").disabled = tradeDay === 0;
    $("t-date").textContent = date ? nice(date) : t("seal.now");
    const results = rows.map((e) => e.opened && e.opened.result_r);
    const known = results.every((r) => typeof r === "number");
    $("t-sum").textContent = !date ? t("seal.wait") : !rows.length ? t("seal.none") : t("seal.day", {
      n: rows.length, up: results.filter((r) => r > 0).length, down: results.filter((r) => r < 0).length,
      sum: signed(known ? results.reduce((a, b) => a + b, 0) : null),
    });
    $("env").hidden = !picked;
    $("v-trades").append($("env"));          // out of the list before the list is emptied
    $("trades").textContent = "";
    rows.forEach(drawRow);
    $("check-day").hidden = !date || !rows.length;
    $("day-res").textContent = "";
    $("day-res").className = "";
    if (focused && picked) { $("trades").querySelector('[aria-expanded="true"]').focus(); }
  };

  const drawOpened = (envelope) => {
    const { trade, opened: end } = envelope;
    $("raw").textContent = end.text;
    $("candles").hidden = !trade;
    if (!trade) { $("e-t").textContent = t("seal.broken", { n: envelope.n }); $("e-s").textContent = ""; return; }
    $("e-t").textContent = t(trade.side === "long" ? "seal.long" : "seal.short", { n: envelope.n });
    const sameDay = trade.opened.slice(0, 10) === end.closed.slice(0, 10);
    $("e-s").textContent = t("seal.times", { opened: moment(trade.opened), closed: sameDay ? end.closed.slice(11, 16) : moment(end.closed) });
    [["seal.entry", price(trade.entry)], ["seal.exit", price(end.exit)], ["seal.stop", price(trade.stop)],
      ["seal.target", price(trade.target)], ["seal.ended", reason(end.why)],
      ["seal.result", signed(end.result_r)]].forEach(([key, value]) => {
      const cell = add($("facts"), "div");
      add(cell, "span", t(key));
      add(cell, "b", value);
    });
    const from = Date.parse(trade.opened) / 1000 - 300;
    const to = Date.parse(end.closed) / 1000 + 300;
    $("candles").href = `https://futures.kraken.com/api/charts/v1/trade/PF_XBTUSD/1m?from=${from}&to=${to}`;
  };

  const drawEnvelope = (envelope) => {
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

  const drawSeals = () => {
    const [key, fields, bad] = sealState;
    $("state").textContent = t(key, fields);
    $("state").classList.toggle("bad", Boolean(bad));
    $("v-trades").hidden = !envelopes;
    if (envelopes) { drawTrades(); }
  };

  /** Hash every envelope of the day again, one after another, in front of the reader. */
  const checkDay = async () => {
    const shown = tradeDay;
    const { rows } = tradeDays[shown];
    const result = $("day-res");
    result.textContent = "";
    result.className = "";
    rows.forEach((e) => drawMark(e.mark, null));
    let good = 0;
    for (const envelope of rows) {
      let fits;
      try { fits = await fitsSeal(envelope); } catch (e) {
        result.className = "bad";
        result.textContent = t("seal.cannot");
        return;
      }
      await new Promise((done) => { setTimeout(done, 90); });       // so the eye can follow it
      if (shown !== tradeDay) { return; }                            // another day was opened meanwhile
      drawMark(envelope.mark, fits && envelope.fits !== false);
      good += fits && envelope.fits !== false ? 1 : 0;
    }
    result.className = good === rows.length ? "ok" : "bad";
    result.textContent = t(good === rows.length ? "seal.day-fits" : "seal.day-wrong", { good, n: rows.length });
  };

  /** Hash the text again, as it is or with the entry made 100 dollars better, and compare. */
  const checkOne = async (cheat) => {
    const envelope = picked;
    let text = envelope.opened.text;
    if (cheat && envelope.trade) {
      const better = envelope.trade.entry + (envelope.trade.side === "long" ? -100 : 100);
      text = text.replace(/"entry":[\d.]+/, `"entry":${better.toFixed(1)}`);
    }
    let hash;
    try { hash = await sha256(text); } catch (e) {
      $("res").className = "bad";
      $("res").textContent = t("seal.cannot");
      return;
    }
    if (envelope !== picked) { return; }               // another one was picked meanwhile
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
    const asked = location.hash.slice(1).split("/")[0];          // #verify/2026-12-31 opens that day
    const view = VIEWS.includes(asked) ? asked : OLD[asked] || "home";
    VIEWS.forEach((name) => $(`v-${name}`).classList.toggle("on", name === view));
    all("nav.tabs a").forEach((link) => {
      if (link.hash === `#${view}`) { link.setAttribute("aria-current", "page"); } else { link.removeAttribute("aria-current"); }
    });
    if (view === "verify" && envelopes && location.hash.includes("/")) { openAskedDay(); clearResult(); drawSeals(); }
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
  const turn = (step) => { tradeDay += step; picked = null; clearResult(); drawTrades(); };
  $("t-older").onclick = () => turn(1);
  $("t-newer").onclick = () => turn(-1);
  $("check-day").onclick = checkDay;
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
  loadSeals().then(() => { drawSeals(); drawDay(); });
  loadFollow().catch(() => {});
}());
