import { Grafik, WAPPEN_CSS, esc, liste, uhr } from "./basis.mjs";

// Scorebug mit allem, was an ihm hängt: Kopfzeile, Tor-, Karten- und 7-Meter-Zeile, Streifen, Time-out,
// Zeitstrafen, leeres Tor, passives Spiel und Pause. Diese Teile haben je ein Feld visible.
// Die Uhr zählt selbst weiter: clock.ms galt zum Zeitpunkt clock.at (Unix-Zeit in ms auf diesem Rechner).
const SLIDE_MS = 280; // Dauer der .28s-Übergänge im CSS
const KOPF_MS = 30000;

export default class Scorebug extends Grafik {
  get css() { return `${WAPPEN_CSS}
    #scorebug { position: absolute; left: 50%; bottom: 48px; transform: translateX(-50%) translateY(20px); opacity: 0; transition: opacity .25s ease, transform .25s ease; text-align: center; }
    #scorebug.show { opacity: 1; transform: translateX(-50%) translateY(0); }
    .round-tag { display: inline-block; background: #000; color: #fff; font-weight: 700; font-size: 20px; letter-spacing: .04em; text-transform: uppercase; padding: 6px 22px; border-radius: 6px 6px 0 0; margin-bottom: -2px; }
    .round-tag.hidden { display: none; }
    .bug { display: flex; align-items: stretch; height: 64px; border-radius: 32px; padding: 3px; background: var(--grad); box-shadow: 0 6px 18px rgba(0,0,0,.35); }
    .bug > * { background: #fff; }
    .side { display: flex; align-items: center; gap: 10px; padding: 0 20px; font-weight: 800; font-size: 26px; letter-spacing: .03em; color: #111; }
    .side.home { border-radius: 29px 0 0 29px; }
    .side.away { border-radius: 0 29px 29px 0; }
    .score { width: 58px; display: flex; align-items: center; justify-content: center; font-size: 34px; font-weight: 900; color: #fff; background: #2b2e32; }
    .clockbox { padding: 0 24px; display: flex; flex-direction: column; align-items: center; justify-content: center; border-left: 2px solid #eee; border-right: 2px solid #eee; min-width: 150px; }
    .time { font-size: 26px; font-weight: 900; color: #111; font-variant-numeric: tabular-nums; }
    .venue { display: block; margin-top: 8px; background: #2b2e32; color: #fff; font-weight: 700; font-size: 18px; letter-spacing: .04em; text-transform: uppercase; padding: 6px 26px; border-radius: 8px; }
    .venue.hidden { display: none; }
    .bug-wrap { position: relative; }
    .bug { position: relative; z-index: 2; }
    .insert-clip { position: absolute; top: 100%; left: 50%; transform: translateX(-50%); overflow: hidden; z-index: 1; }
    .goalline, .cardline { display: inline-flex; align-items: stretch; margin-top: 8px; background: #2b2e32; border-radius: 8px; overflow: hidden; transform: translateY(-120%); opacity: 0; transition: transform .28s ease, opacity .2s ease; }
    .goalline.hidden, .cardline.hidden { display: none; }
    .goalline.show, .cardline.show { transform: translateY(0); opacity: 1; }
    .goalline .gl-who, .cardline .gl-who { display: flex; align-items: center; gap: 8px; padding: 7px 20px; font-size: 18px; font-weight: 600; color: #fff; white-space: nowrap; }
    .goalline .gl-who .num, .cardline .gl-who .num { font-weight: 800; }
    .goalline .gl-who b, .cardline .gl-who b { font-weight: 800; }
    .goalline .gl-div, .cardline .gl-div { width: 1px; background: rgba(255,255,255,.25); }
    .goalline .gl-tag, .cardline .gl-tag { display: flex; align-items: center; gap: 10px; padding: 7px 20px; font-size: 18px; font-weight: 800; color: #fff; text-transform: uppercase; white-space: nowrap; }
    .cardline .swatch { width: 16px; height: 22px; border-radius: 2px; }
    .cardline .swatch.yellow { background: #f2c200; }
    .cardline .swatch.red { background: #e5202c; }
    .goalline .miss { color: #ff8a93; }
    .substat, .timeoutstats { display: flex; flex-direction: column; margin-top: 8px; background: #fff; border-radius: 8px; overflow: hidden; transform: translateY(-120%); opacity: 0; transition: transform .28s ease, opacity .2s ease; box-shadow: 0 6px 18px rgba(0,0,0,.25); }
    .substat.hidden, .timeoutstats.hidden { display: none; }
    .substat.show, .timeoutstats.show { transform: translateY(0); opacity: 1; }
    .substat { flex-direction: row; align-items: stretch; }
    .substat .ss-val { padding: 8px 26px; font-size: 20px; font-weight: 800; color: #111; white-space: nowrap; }
    .substat .ss-label { padding: 8px 20px; font-size: 14px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #555; white-space: nowrap; border-left: 1px solid #eee; border-right: 1px solid #eee; }
    .insert-clip.up { top: auto; bottom: 100%; }
    .timeoutstats { min-width: 480px; margin: 0 0 8px; transform: translateY(120%); }
    #scorebug .round-tag { transform: translateY(calc(-1 * var(--lift, 0px))); transition: transform .28s ease; }
    .timeoutstats .ts-row { display: flex; align-items: center; justify-content: space-between; padding: 7px 26px; font-size: 16px; font-weight: 700; color: #111; border-top: 1px solid #eee; }
    .timeoutstats .ts-row:first-child { border-top: none; }
    .timeoutstats .ts-row .ts-label { font-size: 13px; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; color: #777; }
    .tto-pill { position: absolute; top: 100%; margin-top: 8px; background: #fff; color: #111; font-weight: 800; font-size: 15px; letter-spacing: .03em; padding: 7px 18px; border-radius: 16px; box-shadow: 0 4px 12px rgba(0,0,0,.3); white-space: nowrap; opacity: 0; transition: opacity .2s ease, top .25s ease, bottom .25s ease; }
    .tto-pill.hidden { display: none; }
    .tto-pill.show { opacity: 1; }
    .tto-pill.team-h { left: 10px; }
    .tto-pill.team-a { right: 10px; }
    .tto-pill.stats-mode { top: auto; bottom: 100%; margin-top: 0; margin-bottom: calc(16px + var(--lift, 0px)); }
    .susp-stack { position: absolute; bottom: 100%; display: flex; flex-direction: column; gap: 6px; margin-bottom: calc(16px + var(--lift, 0px)); transition: margin-bottom .28s ease; }
    .susp-stack.left { left: 10px; align-items: flex-start; }
    .susp-stack.right { right: 10px; align-items: flex-end; }
    #scorebug.stats-h .susp-stack.left, #scorebug.stats-a .susp-stack.right { margin-bottom: calc(54px + var(--lift, 0px)); }
    .susp-list { display: contents; }
    .susp-pill { background: #e5202c; color: #fff; font-weight: 800; font-size: 14px; padding: 6px 14px; border-radius: 14px; white-space: nowrap; box-shadow: 0 4px 10px rgba(0,0,0,.3); }
    .empty-pill { position: absolute; top: 100%; margin-top: 8px; background: #fff; color: #111; font-weight: 800; font-size: 14px; letter-spacing: .03em; padding: 6px 16px; border-radius: 14px; white-space: nowrap; box-shadow: 0 4px 10px rgba(0,0,0,.3); opacity: 0; transition: opacity .2s ease; }
    .empty-pill.hidden { display: none; }
    .empty-pill.show { opacity: 1; }
    .empty-pill.left { left: 10px; }
    .empty-pill.right { right: 10px; }
    .susp-stack .empty-pill { position: static; margin: 0; }
    .break-pill { position: absolute; left: -96px; top: 50%; transform: translateY(-50%); background: #e5202c; color: #fff; font-weight: 800; font-size: 15px; padding: 8px 16px; border-radius: 16px; box-shadow: 0 4px 12px rgba(0,0,0,.3); white-space: nowrap; }
    .break-pill.hidden { display: none; }
  `; }

  html() {
    const stapel = (s) => `<div class="susp-stack ${s}"><div class="susp-list"></div><div class="empty-pill hidden passiv"></div></div>`;
    return `<div id="scorebug" class="anim">
      <div class="round-tag hidden" id="header"></div>
      <div class="bug-wrap">
        <div class="bug">
          <div class="side home"><span class="flag" id="flagH"></span><span id="codeH"></span></div>
          <div class="score" id="scoreH"></div>
          <div class="clockbox"><div class="time" id="time"></div></div>
          <div class="score" id="scoreA"></div>
          <div class="side away"><span id="codeA"></span><span class="flag" id="flagA"></span></div>
        </div>
        <div class="insert-clip">
          <div class="goalline hidden" id="goal"></div>
          <div class="cardline hidden" id="card"></div>
          <div class="goalline hidden" id="sevenm"></div>
          <div class="substat hidden" id="strip"></div>
        </div>
        <div class="insert-clip up"><div class="timeoutstats hidden" id="timeoutstats"></div></div>
        <div class="tto-pill hidden" id="tto"></div>
        ${stapel("left")}${stapel("right")}
        <div class="empty-pill hidden left" id="emptyH">LEERES TOR</div>
        <div class="empty-pill hidden right" id="emptyA">LEERES TOR</div>
        <div class="break-pill hidden" id="break"></div>
      </div>
      <div class="venue hidden" id="venue"></div>
    </div>`;
  }

  async load(params) {
    this.slides = {};
    const r = await super.load(params);
    this.takt = setInterval(() => this.zeiten(), 50);
    return r;
  }

  aufraeumen() {
    clearInterval(this.takt);
    Object.values(this.slides || {}).forEach(clearTimeout);
  }

  render() {
    const d = this.data;
    this.bewegt = false;
    for (const [seite, s] of [["home", "H"], ["away", "A"]]) {
      const t = d[seite] || {};
      this.text("#code" + s, t.code);
      this.wappen("#flag" + s, { ...t, code: t.crest || t.code });
      this.text("#score" + s, t.score ?? 0);
    }
    this.zeigen("#venue", !!d.venue);
    this.text("#venue", d.venue);

    const wer = (p) => `<span class="num">${esc(p.nr || "–")}</span>${esc(p.first)} <b>${esc(String(p.name ?? "").toUpperCase())}</b>`;
    const zeile = (links, rechts) => `<span class="gl-who">${links}</span><span class="gl-div"></span><span class="gl-tag">${rechts}</span>`;
    const { goal, card, sevenm, strip } = d;
    this.slide("#goal", goal?.visible && zeile(wer(goal), `${goal.sevenm ? "7-Meter · " : ""}${esc(goal.count)}. Tor`));
    this.slide("#card", card?.visible && zeile(wer(card), `<span class="swatch ${card.color === "red" ? "red" : "yellow"}"></span>${card.color === "red" ? "Rote Karte" : "Gelbe Karte"}`));
    this.slide("#sevenm", sevenm?.visible && zeile(sevenm.nr ? wer(sevenm) : `<b>${esc(String(sevenm.name ?? "").toUpperCase())}</b>`, `7-Meter ${sevenm.made ? "verwandelt" : '<span class="miss">verfehlt</span>'}`));
    this.slide("#strip", strip?.visible && `<span class="ss-val">${esc(strip.home)}</span><span class="ss-label">${esc(strip.label)}</span><span class="ss-val">${esc(strip.away)}</span>`);

    const tto = d.timeout?.visible ? d.timeout : null;
    this.timeout(tto);
    const inTimeout = (team) => !!tto && tto.team === team; // dort sitzt dann die TTO-Pille
    const pille = (sel, an) => { this.zeigen(sel, an); this.$(sel).classList.toggle("show", !!an); };
    for (const [team, seite] of [["H", "left"], ["A", "right"]]) {
      pille("#empty" + team, d.emptyGoal && d.emptyGoal[team === "H" ? "home" : "away"] && !inTimeout(team));
      const passiv = d.passive?.visible && d.passive.team === team && !inTimeout(team);
      if (passiv) this.text(`.${seite} .passiv`, `PASSIV · ${d.passive.passes ?? 0}/4 PÄSSE`);
      pille(`.${seite} .passiv`, passiv);
    }
    this.zeiten();
    return this.bewegt ? SLIDE_MS : 0;
  }

  // Zeile fährt hinter dem Spielstand heraus bzw. wieder hinein, bevor sie aus dem Layout genommen wird
  slide(sel, html) {
    const e = this.$(sel);
    if (html) {
      clearTimeout(this.slides[sel]);
      if (e.htmlNeu !== html) { e.htmlNeu = html; e.innerHTML = html; }
      e.classList.remove("hidden");
      if (e.classList.contains("show")) return;
      void e.offsetWidth;
      e.classList.add("show");
      this.bewegt = true;
    } else if (e.classList.contains("show")) {
      e.classList.remove("show");
      if (this.sofort) { e.classList.add("hidden"); return; }
      this.slides[sel] = setTimeout(() => e.classList.add("hidden"), SLIDE_MS);
      this.bewegt = true;
    }
  }

  // Time-out: Pille mit laufender Dauer, mit rows zusätzlich die Tabelle über dem Spielstand
  timeout(t) {
    const rows = t ? liste(t.rows) : [];
    this.slide("#timeoutstats", rows.length ? rows.map((r) =>
      `<div class="ts-row"><span>${esc(r.home || "–")}</span><span class="ts-label">${esc(r.label)}</span><span>${esc(r.away || "–")}</span></div>`).join("") : null);
    const bug = this.$("#scorebug"), p = this.$("#tto");
    bug.style.setProperty("--lift", rows.length ? `${this.$("#timeoutstats").offsetHeight + 8}px` : "0px");
    bug.classList.toggle("stats-h", !!rows.length && t.team === "H");
    bug.classList.toggle("stats-a", !!rows.length && t.team === "A");
    p.classList.toggle("hidden", !t);
    p.classList.toggle("team-h", !!t && t.team === "H");
    p.classList.toggle("team-a", !!t && t.team === "A");
    p.classList.toggle("stats-mode", !!rows.length);
    void p.offsetWidth;
    p.classList.toggle("show", !!t);
  }

  // Alles, was von selbst weiterläuft
  zeiten() {
    const { clock = {}, clockText, headers, timeout, breakEndsAt, suspensions } = this.data, jetzt = Date.now();
    const seit = clock.running ? Math.max(0, jetzt - (clock.at ?? jetzt)) : 0;
    const ms = Math.min(clock.endMs ?? Infinity, (clock.ms || 0) + seit);
    this.text("#time", clockText || uhr(ms));

    const kopf = liste(headers).filter((x) => String(x ?? "").trim());
    this.zeigen("#header", !!kopf.length);
    if (kopf.length) this.text("#header", kopf[Math.floor(jetzt / KOPF_MS) % kopf.length]); // Wanduhr: alle Browserquellen synchron

    if (timeout?.visible) this.text("#tto", `TTO ${uhr(jetzt - timeout.startedAt)}`);
    this.zeigen("#break", !!breakEndsAt);
    if (breakEndsAt) this.text("#break", uhr(breakEndsAt - jetzt));

    const strafe = (s) => `<div class="susp-pill">${esc(s.nr || "–")} ${esc(String(s.name ?? "").toUpperCase())} · ${uhr(s.remainingMs - (ms - (clock.ms || 0)))}</div>`;
    for (const [team, seite] of [["H", "left"], ["A", "right"]]) {
      const html = liste(suspensions).filter((s) => s.team === team).map(strafe).join(""), e = this.$(`.${seite} .susp-list`);
      if (e.htmlNeu !== html) { e.htmlNeu = html; e.innerHTML = html; }
    }
  }
}
