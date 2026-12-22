// Handball-Grafiken: Server für OBS-Browserquelle + Bitfocus Companion (Stream Deck + / XL)
// Start: node server.js   (Port 3000, per PORT überschreibbar)
const fs = require("fs");
const path = require("path");
const http = require("http");
const express = require("express");
const { WebSocketServer } = require("ws");
const { applyKader } = require("./kader"); // Spieltag: Heim/Gast und Aufgebot aus Vereine + Kader
const grist = require("./grist"); // primäre Datenquelle (GRIST_DOC, GRIST_KEY) – siehe GRIST.md

const PORT = process.env.PORT || 3000;

// ------------------------------------------------------------------ Daten (aus Grist)
let data = { design: {}, match: {}, players: [], staff: [], presets: [], results: [], social: [], statcards: [] };

function buildData(rows, players) {
  const staff = (rows.Staff || []).map((s) => ({
    team: teamOf(s.Team), role: String(s.Rolle || ""), name: String(s.Name || ""), photo: String(s.Foto || ""), info: String(s.Info || ""),
  }));
  const presets = (rows.Bauchbinden || []).filter((x) => String(x.ID || "").trim()).map((x) => ({
    id: String(x.ID).trim(),
    logo: String(x.Logo || ""),
    cols: [1, 2, 3, 4].map((i) => ({ name: String(x["Name" + i] || ""), sub: String(x["Funktion" + i] || "") })).filter((c) => c.name),
  }));
  const results = [];
  for (const x of (rows.Ergebnisse || []).filter((x) => String(x.ID || "").trim())) {
    const id = String(x.ID).trim();
    let t = results.find((q) => q.id === id);
    if (!t) results.push((t = { id, title: String(x.Titel || ""), logo: String(x.Logo || ""), rows: [] }));
    if (x.Titel && !t.title) t.title = String(x.Titel);
    t.rows.push({ home: String(x.Heim || ""), h: x.Tore_H, a: x.Tore_A, away: String(x.Gast || "") });
  }
  const social = (rows.Social || []).filter((x) => String(x.ID || "").trim()).map((x) => ({
    id: String(x.ID).trim(), t1: String(x.Zeile1 || ""), i1: String(x.Icon1 || ""), t2: String(x.Zeile2 || ""), i2: String(x.Icon2 || ""),
  }));
  const statcards = (rows.Statistikkarten || []).filter((x) => String(x.ID || "").trim()).map((x) => ({
    id: String(x.ID).trim(), team: teamOf(x.Team), nr: x.Nummer === "" ? null : Number(x.Nummer), title: String(x.Titel || ""),
    line1: String(x.Zeile1 || ""), line2: String(x.Zeile2 || ""), form: String(x.Form || ""), total: String(x.Gesamt || ""), pct: String(x.Quote || ""),
  }));
  return { design: rows.design || {}, match: rows.match || {}, players, staff, presets, results, social, statcards };
}

let hinweise = []; // Auffälligkeiten beim letzten Laden (z. B. nur 6 Spieler auf Start)
async function loadData() {
  if (!grist.enabled) {
    console.log("Grist nicht konfiguriert (GRIST_DOC/GRIST_KEY fehlen oder ~/.handball-grist.json) – Spieler-/Tabellendaten bleiben leer.");
    return;
  }
  try {
    const rows = await grist.loadRows();
    const players = await grist.loadPlayers();
    const neu = buildData(rows, players);
    const kader = applyKader(neu, rows);
    data = neu;
    hinweise = kader.hinweise;
    console.log(`Grist geladen: ${data.players.length} Spieler, Tabellen: ${Object.keys(rows).join(", ") || "(keine)"}`);
    kader.info.forEach((x) => console.log("Spieltag: " + x));
    hinweise.forEach((x) => console.log("  Hinweis: " + x));
  } catch (e) {
    console.error("Grist-Laden fehlgeschlagen:", e.message);
  }
}

// ------------------------------------------------------------------ Zustand
// Keine Nachspielzeit-Anzeige wie im Fußball: die Handball-Uhr stoppt ohnehin bei jedem Pfiff.
const state = {
  score: { H: 0, A: 0 },
  clock: { running: false, baseMs: 0, startedAt: null, half: 1 }, // baseMs = gespielte Zeit bei Start
  select: { team: "H", index: 0 }, // gewählter Spieler (Dial)
  timeouts: { H: 3, A: 3 }, // verbleibende Team-Time-outs
  suspensions: [], // aktive 2-Minuten-Zeitstrafen: { id, team, nr, name, startMs, endMs }
  lastGoalAtMs: { H: null, A: null }, // Spieluhr-Zeitpunkt (clockMs) des letzten eigenen Tores je Team
  fastbreaks: { H: { made: 0, att: 0 }, A: { made: 0, att: 0 } }, // Konter: verwandelt/Versuche
  saves: { H: { made: 0, shots: 0 }, A: { made: 0, shots: 0 } }, // Paraden: gehalten/Würfe aufs Tor (je Torhüter-Team)
  passes: { H: 0, A: 0 }, // Gespielte Pässe seit Anzeige des passiven Spiels
  hashtag: "", // frei eingegebener Hashtag, rotiert mit Halbzeit/Spieltag/Spielort in der Scorebug-Kopfzeile
  timeoutStatRows: { // kurze Spielstatistik während eines Timeouts bzw. der Endstatistik, von Hand in der Steuerung gepflegt
    shooting: { H: "", A: "" }, turnovers: { H: "", A: "" }, suspensions: { H: "", A: "" }, duration: { H: "", A: "" },
    nineM: { H: "", A: "" }, otherclear: { H: "", A: "" }, attackeff: { H: "", A: "" },
  },
  attackChart: { // Angriffsauswertung je Team: Freitext (z. B. "5/6 | 83%"), von Hand gepflegt; 7 Zonen von links nach rechts
    H: { sevenm: "", breakthrough: "", longdistance: "", zones: ["", "", "", "", "", "", ""] },
    A: { sevenm: "", breakthrough: "", longdistance: "", zones: ["", "", "", "", "", "", ""] },
  },
  show: {
    scorebug: false, scorebugIntro: false, lineupH: false, lineupA: false, referees: false,
    lowerthird: null, player: null, card: null, timeout: null, sevenm: null, goal: null,
    sub: null, fulltime: null, results: null, social: null, statkarte: null,
    konter: false, lastgoal: false, paraden: false, timeoutStats: false,
    emptygoal: { H: false, A: false }, passiv: null,
    topscorers: false, goaltimeline: null, halftimeStats: false, attackchart: null, goalswindow: false,
    finalStats: false, shootout: false,
  },
  halfScore: null, // Spielstand beim Setzen der 2. Halbzeit, für Karten "Ende 1. Halbzeit"
  shootout: [], // 7-Meter-Werfen: { team, nr, name, made } in Wurf-Reihenfolge, zählt nicht zum Spielstand
  events: [], // Karten/Zeitstrafen/Wechsel (für Companion-Anzeige und Verlauf)
};
const NEUES_SPIEL = structuredClone(state); // Ausgangszustand für "Neues Spiel"
let suspensionSeq = 1;
let scorebugIntroTimer = null;
let introPending = false; // true nach "Halbzeit setzen", bis zum nächsten Anpfiff (Start) – dann kurz Runde + Spielort zeigen
let goalTimer = null;
let cardTimer = null;
let sevenmTimer = null;
let subTimer = null;
let picked = false; // Spieler seit dem letzten Wurf im 7-Meter-Werfen bewusst gewählt? Sonst bleibt der Wurf ohne Namen
const SCOREBUG_INTRO_MS = 6000; // Runde + Spielort so lange mit anzeigen, danach nur noch der kompakte Scorebug
const GOAL_INSERT_MS = 4000; // Torschütze-Zeile so lange unter dem Scorebug einblenden
const CARD_INSERT_MS = 4500; // Karten-Zeile so lange unter dem Scorebug einblenden (Original: ca. 4 s)
const SEVENM_INSERT_MS = 4000; // 7-Meter-Zeile so lange unter dem Scorebug einblenden
const SUB_INSERT_MS = 8000; // Wechsel-Karte so lange nach dem letzten Wechsel stehen lassen

const nowMs = () => Date.now();

// ------------------------------------------------------------------ Spielstand sichern
// Nach jeder Änderung (und jede Sekunde bei laufender Uhr) auf die Platte, damit ein Neustart mitten im Spiel nichts verliert.
// Eine Datei pro Port: ein Testserver auf einem anderen Port überschreibt so nie den Live-Stand.
const STATE_FILE = path.join(__dirname, "state", `spielstand-${PORT}.json`);
const KURZER_AUSFALL_MS = 10 * 60 * 1000; // bis dahin geht alles nahtlos weiter, danach: Uhr steht, Grafiken aus
const VERFALL_MS = 6 * 60 * 60 * 1000; // älter = anderes Spiel, Start bei 0:0
let saveWarned = false;
function saveState() {
  try {
    fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
    // erst daneben schreiben, dann umbenennen: so bleibt bei einem Absturz während des Schreibens die alte Datei heil
    fs.writeFileSync(STATE_FILE + ".tmp", JSON.stringify({ savedAt: nowMs(), suspensionSeq, introPending, pendingOut, state }));
    fs.renameSync(STATE_FILE + ".tmp", STATE_FILE);
    saveWarned = false;
  } catch (e) {
    if (!saveWarned) { saveWarned = true; console.error("Spielstand kann nicht gesichert werden:", e.message); }
  }
}
function loadState() {
  let saved;
  try { saved = JSON.parse(fs.readFileSync(STATE_FILE, "utf8")); }
  catch (e) {
    if (e.code !== "ENOENT") {
      console.error("Gesicherter Spielstand nicht lesbar, Start bei 0:0:", e.message);
      try { fs.renameSync(STATE_FILE, STATE_FILE + ".defekt"); } catch {}
    }
    return;
  }
  const age = nowMs() - Number(saved.savedAt);
  if (!saved.state || !(age < VERFALL_MS)) {
    try { fs.renameSync(STATE_FILE, STATE_FILE + ".alt"); } catch {}
    console.log("Gesicherter Spielstand ist älter als 6 Stunden, Start bei 0:0");
    return;
  }
  const s = saved.state;
  for (const key of Object.keys(state)) if (s[key] !== undefined) state[key] = s[key];
  // kurze Einblendungen hängen an Timern, die es nach dem Neustart nicht mehr gibt
  state.show = { ...structuredClone(NEUES_SPIEL.show), ...s.show, goal: null, card: null, sevenm: null, sub: null, scorebugIntro: false };
  if (age > KURZER_AUSFALL_MS) {
    const c = state.clock;
    if (c.running) state.clock = { ...c, baseMs: c.baseMs + (saved.savedAt - c.startedAt), running: false, startedAt: null };
    state.show = structuredClone(NEUES_SPIEL.show);
  }
  suspensionSeq = saved.suspensionSeq || 1;
  introPending = !!saved.introPending;
  pendingOut = saved.pendingOut || null;
  console.log(`Spielstand wiederhergestellt: ${state.score.H}:${state.score.A}, Uhr ${state.clock.running ? "läuft" : "steht"}${age > KURZER_AUSFALL_MS ? ", Grafiken aus (Ausfall über 10 Minuten)" : ""}`);
}
// Ende der laufenden Halbzeit auf der Spieluhr (30:00, 60:00, Verlängerung 65:00, 70:00; Längen aus Spiel.halbzeit_min und verlaengerung_min)
const halfMs = () => Number(data.match.halbzeit_min || 30) * 60 * 1000;
const otMs = () => Number(data.match.verlaengerung_min || 5) * 60 * 1000;
// Beginn eines Abschnitts: 1/2 = Halbzeiten, 3/4 = Halbzeiten der Verlängerung (60:00 und 65:00), 5 = Ende der Verlängerung
const halfStartMs = (n) => Math.min(n - 1, 2) * halfMs() + Math.max(0, n - 3) * otMs();
const clockEndMs = () => halfStartMs(state.clock.half + 1);
function clockMs() {
  const c = state.clock;
  return Math.min(clockEndMs(), c.baseMs + (c.running ? nowMs() - c.startedAt : 0));
}
function clockSnapshot() {
  const c = state.clock;
  return { running: c.running, ms: clockMs(), endMs: clockEndMs(), half: c.half, serverTime: nowMs() };
}
const roster = (team) => data.players.filter((p) => p.team === team);
function selectable() {
  return roster(state.select.team);
}
function selected() {
  const l = selectable();
  if (!l.length) return null;
  state.select.index = ((state.select.index % l.length) + l.length) % l.length;
  return l[state.select.index];
}
const fmt = (p) => (p ? `${p.nr ?? "–"} ${p.last}` : "-");
// bei 30:00 / 60:00 noch Minute 30 / 60 (z. B. 7-Meter nach der Sirene), nicht 31 / 61
const clockLabel = () => `${Math.floor(Math.min(clockMs(), clockEndMs() - 1) / 60000) + 1}'`;

// abgelaufene Zeitstrafen nach 5 s "frei" wieder entfernen, Rest mit Restzeit versehen
function suspensionsSnapshot() {
  const ms = clockMs();
  state.suspensions = state.suspensions.filter((s) => s.endMs - ms > -5000);
  return state.suspensions.map((s) => ({ ...s, remainingMs: Math.max(0, s.endMs - ms) }));
}

function publicState() {
  const sel = selected();
  return {
    score: state.score,
    clock: clockSnapshot(),
    select: { team: state.select.team, index: state.select.index, label: fmt(sel), player: sel },
    timeouts: state.timeouts,
    suspensions: suspensionsSnapshot(),
    lastGoalAtMs: state.lastGoalAtMs,
    halfScore: state.halfScore,
    fastbreaks: state.fastbreaks,
    saves: state.saves,
    passes: state.passes,
    timeoutStatRows: state.timeoutStatRows,
    attackChart: state.attackChart,
    hashtag: state.hashtag,
    show: state.show,
    pendingOut: typeof pendingOut !== "undefined" && pendingOut ? fmt(pendingOut.p) : null,
    shootout: { throws: state.shootout, ...shootoutStand() },
    events: state.events, // alle: Top-Torschützen und Tor-Verteilung zählen daraus
    data,
  };
}

// ------------------------------------------------------------------ WebSocket + HTTP
const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: "/ws" });

function broadcast(type = "state", extra = {}) {
  saveState();
  const msg = JSON.stringify({ type, state: publicState(), ...extra });
  wss.clients.forEach((c) => c.readyState === 1 && c.send(msg));
}
wss.on("connection", (ws) => ws.send(JSON.stringify({ type: "state", state: publicState() })));

app.use(express.static(path.join(__dirname, "public")));
app.use("/media", express.static(path.join(__dirname, "data")));
app.use("/ograf", express.static(path.join(__dirname, "ograf")));

// Optional: Werte als Custom Variables nach Bitfocus Companion schreiben (z. B. für den Touchstrip).
// Aktivieren mit COMPANION_URL=http://127.0.0.1:8000 – die Variablen müssen in Companion angelegt sein.
const COMPANION_URL = process.env.COMPANION_URL || "";
const lastPushed = {};
let companionWarned = false;
function pushCompanion() {
  if (!COMPANION_URL) return;
  const vars = {
    gfx_select: fmt(selected()),
    gfx_team: state.select.team === "H" ? data.match.kurz_home || "H" : data.match.kurz_away || "A",
    gfx_score_h: String(state.score.H),
    gfx_score_a: String(state.score.A),
    gfx_sub_out: typeof pendingOut !== "undefined" && pendingOut ? fmt(pendingOut.p) : "-",
    gfx_timeout_h: String(state.timeouts.H),
    gfx_timeout_a: String(state.timeouts.A),
  };
  for (const [name, value] of Object.entries(vars)) {
    if (lastPushed[name] === value) continue;
    lastPushed[name] = value;
    fetch(`${COMPANION_URL}/api/custom-variable/${name}/value?value=${encodeURIComponent(value)}`, { method: "POST" }).catch((e) => {
      delete lastPushed[name];
      if (!companionWarned) { companionWarned = true; console.warn("Companion nicht erreichbar:", e.message); }
    });
  }
}

const ok = (res, extra = {}) => {
  broadcast();
  pushCompanion();
  res.json({ ok: true, ...extra, select: fmt(selected()) });
};
const bad = (res, msg) => res.status(400).json({ ok: false, error: msg });
const teamOf = (v) => (/^(A|G)/i.test(String(v ?? "").trim()) ? "A" : "H");

// Zustand lesen (auch für Companion: Variablen)
app.get("/api/state", (req, res) => res.json(publicState()));
app.get("/api/select/label", (req, res) => res.type("text").send(fmt(selected())));

// Spielstand
app.get("/api/score/:team/:delta", (req, res) => {
  const t = teamOf(req.params.team);
  const d = Number(req.params.delta);
  if (!Number.isFinite(d)) return bad(res, "delta ungültig");
  state.score[t] = Math.max(0, state.score[t] + d);
  ok(res, { score: state.score });
});
app.get("/api/score/reset", (req, res) => { state.score = { H: 0, A: 0 }; state.events = state.events.filter((e) => e.type !== "goal"); ok(res); });

// 7-Meter-Zeile einblenden, geht von selbst wieder weg
function showSevenm(team, p, result) {
  state.show.sevenm = { team, nr: p ? p.nr : null, first: p ? p.first : "", name: p ? p.last : "", result };
  clearTimeout(sevenmTimer);
  sevenmTimer = setTimeout(() => { state.show.sevenm = null; broadcast(); }, SEVENM_INSERT_MS);
}

// Tor mit Torschütze (gewählter Spieler, wenn aus dem Team) – regulär, per 7-Meter, oder zurücknehmen
app.get("/api/goal/:team{/:mode}", (req, res) => {
  const t = teamOf(req.params.team);
  if (req.params.mode === "undo") {
    state.score[t] = Math.max(0, state.score[t] - 1);
    const i = state.events.map((e) => e.type === "goal" && e.team === t).lastIndexOf(true);
    if (i >= 0) state.events.splice(i, 1);
    return ok(res, { score: state.score });
  }
  const p = state.select.team === t ? selected() : null;
  const sevenm = req.params.mode === "7m";
  state.score[t] += 1;
  state.lastGoalAtMs[t] = clockMs();
  passivAus();
  state.events.push({ type: "goal", team: t, nr: p ? p.nr : null, name: p ? p.last : "", minute: clockLabel(), sevenm });
  if (sevenm) showSevenm(t, p, "tor");
  if (p) {
    const count = state.events.filter((e) => e.type === "goal" && e.team === t && e.nr === p.nr).length;
    state.show.goal = { team: t, nr: p.nr, first: p.first, name: p.last, count };
    clearTimeout(goalTimer);
    goalTimer = setTimeout(() => { state.show.goal = null; broadcast(); }, GOAL_INSERT_MS);
  }
  ok(res, { score: state.score });
});
// 7-Meter verfehlt/gehalten (ohne Tor)
app.get("/api/sevenm/miss", (req, res) => {
  showSevenm(state.select.team, selected(), "verfehlt");
  ok(res);
});
app.get("/api/sevenm/off", (req, res) => { clearTimeout(sevenmTimer); state.show.sevenm = null; ok(res); });

// Uhr (2 x Halbzeit, Länge aus Spiel.halbzeit_min, Standard 30)
app.get("/api/clock/start", (req, res) => {
  if (!state.clock.running && clockMs() >= clockEndMs()) {
    return bad(res, [
      "1. Halbzeit ist abgelaufen – zuerst 2. Halbzeit setzen", "Spielzeit ist abgelaufen – für eine Verlängerung zuerst Verl. 1. HZ setzen",
      "Zuerst 2. Halbzeit der Verlängerung setzen", "Verlängerung ist abgelaufen"][state.clock.half - 1]);
  }
  startClock();
  ok(res);
});
function startClock() {
  if (!state.clock.running) {
    state.clock.running = true;
    state.clock.startedAt = nowMs();
    // Beim Anpfiff einer Halbzeit kurz Runde + Spielort wieder einblenden (wie im Original beim 2. Halbzeit-Anpfiff)
    if (introPending && state.show.scorebug) {
      state.show.scorebugIntro = true;
      clearTimeout(scorebugIntroTimer);
      scorebugIntroTimer = setTimeout(() => { state.show.scorebugIntro = false; broadcast(); }, SCOREBUG_INTRO_MS);
    }
    introPending = false;
  }
}
// Scorebug einblenden = Anpfiff, wenn die Uhr bei 0:00 oder 30:00 steht. Nach Ablauf der 1. Halbzeit wird dabei die 2. gesetzt.
// Sonst (mitten im Spiel, 60:00, Verlängerung) bleibt die Uhr, wie sie ist.
function anpfiffMitScorebug() {
  if (state.clock.running || state.clock.half > 2) return;
  if (state.clock.half === 1 && clockMs() >= clockEndMs()) setHalf(2);
  if (clockMs() === halfStartMs(state.clock.half)) startClock();
}
app.get("/api/clock/pause", (req, res) => {
  if (state.clock.running) { state.clock.baseMs = clockMs(); state.clock.running = false; state.clock.startedAt = null; }
  ok(res);
});
app.get("/api/clock/set/:min{/:sec}", (req, res) => {
  const m = Number(req.params.min), s = Number(req.params.sec || 0);
  if (!Number.isFinite(m) || !Number.isFinite(s)) return bad(res, "Zeit ungültig");
  const wasRunning = state.clock.running;
  state.clock.baseMs = Math.max(0, (m * 60 + s) * 1000);
  state.clock.startedAt = wasRunning ? nowMs() : null;
  ok(res);
});
app.get("/api/clock/adjust/:seconds", (req, res) => {
  const d = Number(req.params.seconds);
  if (!Number.isFinite(d)) return bad(res, "Sekunden ungültig");
  const wasRunning = state.clock.running;
  const cur = clockMs();
  state.clock.baseMs = Math.max(0, cur + d * 1000);
  state.clock.startedAt = wasRunning ? nowMs() : null;
  ok(res);
});
app.get("/api/clock/half/:n", (req, res) => {
  const n = [1, 2, 3, 4].includes(Number(req.params.n)) ? Number(req.params.n) : 1; // 3/4 = Verlängerung
  setHalf(n);
  ok(res);
});
function setHalf(n) {
  if (n === 1) state.halfScore = null;
  else if (state.clock.half === 1) state.halfScore = { ...state.score };
  if (n > 2) state.show.fulltime = null; // Endstand nach 60:00 wieder wegnehmen, sonst bliebe "SPIELENDE" statt der Uhr
  state.clock = { running: false, baseMs: halfStartMs(n), startedAt: null, half: n };
  introPending = true;
  passivAus();
  if (n === 1) {
    state.timeouts = { H: Number(data.match.timeouts_je_team || 3), A: Number(data.match.timeouts_je_team || 3) };
    state.suspensions = [];
    state.lastGoalAtMs = { H: null, A: null };
    state.fastbreaks = { H: { made: 0, att: 0 }, A: { made: 0, att: 0 } };
    state.saves = { H: { made: 0, shots: 0 }, A: { made: 0, shots: 0 } };
  }
}

// Spielerauswahl (Dials Stream Deck +)
app.get("/api/select/team/:team", (req, res) => { state.select = { team: teamOf(req.params.team), index: 0 }; ok(res); });
app.get("/api/select/toggle-team", (req, res) => { state.select = { team: state.select.team === "H" ? "A" : "H", index: 0 }; ok(res); });
app.get("/api/select/step/:delta", (req, res) => {
  const d = Number(req.params.delta);
  if (!Number.isFinite(d)) return bad(res, "delta ungültig");
  state.select.index += d;
  selected();
  picked = true;
  if (state.show.player) vorstellen(); // offene Vorstellung geht mit; ein blosser Teamwechsel ändert sie nicht
  ok(res);
});
app.get("/api/select/nr/:team/:nr", (req, res) => {
  const t = teamOf(req.params.team);
  const idx = roster(t).findIndex((p) => p.nr === Number(req.params.nr));
  if (idx < 0) return bad(res, "Spieler nicht gefunden");
  state.select = { team: t, index: idx };
  picked = true;
  if (state.show.player) vorstellen(); // offene Vorstellung geht mit; ein blosser Teamwechsel ändert sie nicht
  ok(res);
});

// Grafiken ein/aus
const TOGGLES = {
  scorebug: "scorebug", "lineup-h": "lineupH", "lineup-a": "lineupA", referees: "referees",
  konter: "konter", "last-goal": "lastgoal", paraden: "paraden", "timeout-stats": "timeoutStats",
  "top-scorers": "topscorers", "halftime-stats": "halftimeStats",
  "goals-window": "goalswindow", "final-stats": "finalStats", shootout: "shootout",
};
// Diese vier teilen sich den Streifen unter dem Spielstand: Wer eingeschaltet wird, löst die anderen ab
const STREIFEN = ["konter", "paraden", "lastgoal", "goalswindow"];
// Top-Torschützen: "half" (nur 1. Halbzeit), "final" (Spielende) oder "live". Bei on/toggle entscheidet der Spielabschnitt.
function topscorersPhase(mode) {
  if (mode === "half" || mode === "final") return mode;
  if (mode !== "on" && (mode !== "toggle" || state.show.topscorers)) return false;
  if (state.show.fulltime && state.show.fulltime.kind === "final") return "final";
  if (state.clock.half === 1) return "half";
  return (state.clock.half % 2 === 0 && !state.clock.running && clockMs() >= clockEndMs()) ? "final" : "live";
}
app.get("/api/show/:name{/:mode}", (req, res) => {
  const key = TOGGLES[req.params.name];
  if (!key) return bad(res, "unbekannte Grafik");
  const mode = req.params.mode || "toggle";
  const warAn = state.show[key];
  if (key === "topscorers") state.show[key] = topscorersPhase(mode);
  else state.show[key] = mode === "toggle" ? !state.show[key] : mode === "on";
  if (STREIFEN.includes(key) && state.show[key]) STREIFEN.forEach((k) => { if (k !== key) state.show[k] = false; });
  if (key === "scorebug") {
    if (state.show.scorebug && !warAn) anpfiffMitScorebug();
    clearTimeout(scorebugIntroTimer);
    if (state.show.scorebug) {
      state.show.scorebugIntro = true;
      scorebugIntroTimer = setTimeout(() => { state.show.scorebugIntro = false; broadcast(); }, SCOREBUG_INTRO_MS);
    } else {
      state.show.scorebugIntro = false;
    }
  }
  ok(res);
});

// Team-Time-out: Zähler geht beim Einblenden runter, reset setzt auf timeouts_je_team zurück
// reset muss vor :team stehen, sonst wird "reset" als Teamname gelesen und löst ein Time-out für Heim aus
app.get("/api/timeout/reset", (req, res) => {
  const n = Number(data.match.timeouts_je_team || 3);
  state.timeouts = { H: n, A: n };
  ok(res, { timeouts: state.timeouts });
});
app.get("/api/timeout/:team{/:mode}", (req, res) => {
  const t = teamOf(req.params.team);
  const mode = req.params.mode || "toggle";
  const active = state.show.timeout && state.show.timeout.team === t;
  if (mode === "off" || (mode === "toggle" && active)) { state.show.timeout = null; state.show.timeoutStats = false; return ok(res); }
  if (state.timeouts[t] <= 0) return bad(res, `${t === "H" ? data.match.team_home || "Heim" : data.match.team_away || "Gast"}: keine Time-outs mehr`);
  if (!active) state.timeouts[t] -= 1;
  state.show.timeout = { team: t, startedAt: nowMs() };
  ok(res, { timeouts: state.timeouts });
});
const TIMEOUTSTAT_KEYS = ["shooting", "turnovers", "suspensions", "duration", "nineM", "otherclear", "attackeff"];
// Ohne Wert (leeres Feld in der Steuerung) gilt die Zeile wieder als nicht gesetzt, ebenso bei der Angriffsauswertung
const freitext = (v) => String(v ?? "").trim();
app.get("/api/timeoutstats/:key/:team{/:value}", (req, res) => {
  const { key } = req.params;
  if (!TIMEOUTSTAT_KEYS.includes(key)) return bad(res, "unbekannte Statistik-Zeile");
  const t = teamOf(req.params.team);
  state.timeoutStatRows[key][t] = freitext(req.params.value);
  ok(res, { timeoutStatRows: state.timeoutStatRows });
});
// Angriffsauswertung (Attack Chart): 7-M-Wurf/Durchbruch/Distanzwurf + 7 Zonen von links nach rechts, alles Freitext von Hand
const ATTACKCHART_FIELDS = ["sevenm", "breakthrough", "longdistance"];
app.get("/api/attackchart/:team/field/:key{/:value}", (req, res) => {
  const t = teamOf(req.params.team);
  if (!ATTACKCHART_FIELDS.includes(req.params.key)) return bad(res, "unbekanntes Feld");
  state.attackChart[t][req.params.key] = freitext(req.params.value);
  ok(res, { attackChart: state.attackChart });
});
app.get("/api/attackchart/:team/zone/:idx{/:value}", (req, res) => {
  const t = teamOf(req.params.team);
  const idx = Number(req.params.idx);
  if (!(idx >= 0 && idx < 7)) return bad(res, "Zone muss 0–6 sein");
  state.attackChart[t].zones[idx] = freitext(req.params.value);
  ok(res, { attackChart: state.attackChart });
});
app.get("/api/attackchart/:team/show{/:mode}", (req, res) => {
  const t = teamOf(req.params.team);
  const mode = req.params.mode || "toggle";
  const active = state.show.attackchart && state.show.attackchart.team === t;
  state.show.attackchart = mode === "off" || (mode === "toggle" && active) ? null : { team: t, phase: mode }; // phase half/final: nur für die Tasten im Ablauf
  ok(res);
});

// Tor-Verteilung: Balkendiagramm je Minute – 1. oder 2. Halbzeit auswählbar, erneuter Klick auf dieselbe Halbzeit blendet aus
app.get("/api/goaltimeline/:half{/:mode}", (req, res) => {
  const half = Number(req.params.half) === 2 ? 2 : 1;
  const mode = req.params.mode || "toggle";
  const active = state.show.goaltimeline && state.show.goaltimeline.half === half;
  state.show.goaltimeline = mode === "off" || (mode !== "on" && active) ? null : { half };
  ok(res);
});


// Bauchbinden: 1-4 Spalten, Breite dynamisch (Client). komm, komm2 (beide), experte, reporter, spieler, preset/<ID>
function ltItem(kind, id) {
  const m = data.match;
  const lbl = (k, def) => data.design[k] || def;
  if (kind === "komm") return { key: kind, cols: [{ name: m.kommentator, sub: lbl("label_commentator", "Kommentator") }] };
  if (kind === "komm2") return { key: kind, cols: [{ name: m.kommentator, sub: lbl("label_commentator", "Kommentator") }, { name: m.experte, sub: lbl("label_expert", "Experte") }].filter((c) => c.name) };
  if (kind === "experte") return { key: kind, cols: [{ name: m.experte, sub: lbl("label_expert", "Experte") }] };
  if (kind === "reporter") return { key: kind, cols: [{ name: m.reporter, sub: lbl("label_reporter", "Reporter") }] };
  if (kind === "spieler") {
    const p = selected();
    if (!p) return null;
    return { key: kind + p.team + p.nr, team: state.select.team, cols: [{ name: `${p.first} ${p.last}`.trim(), sub: `${p.nr} · ${p.pos}` }] };
  }
  if (kind === "statistik") {
    const p = selected();
    if (!p) return null;
    const games = Number(p.games) || 0;
    const goals = Number(p.goals) || 0;
    const avg = games > 0 ? (goals / games).toFixed(1) : "0.0";
    return { key: kind + p.team + p.nr, team: state.select.team, cols: [{ name: `${p.first} ${p.last}`.trim(), sub: `${p.nr} · ${p.pos}` }], stat: `${avg} Tore/Spiel` };
  }
  if (kind === "preset") {
    const pr = data.presets.find((x) => x.id.toLowerCase() === String(id).toLowerCase());
    return pr ? { key: "preset" + pr.id, cols: pr.cols, logo: pr.logo } : null;
  }
  return null;
}
function lowerthird(req, res, kind, id, mode) {
  const item = ltItem(kind, id);
  if (!item || !item.cols.length || !item.cols[0].name) return bad(res, "Bauchbinde nicht verfügbar (Daten fehlen?)");
  const active = state.show.lowerthird && state.show.lowerthird.key === item.key;
  state.show.lowerthird = mode === "off" || (mode !== "on" && active) ? null : item;
  ok(res);
}
app.get("/api/lowerthird/preset/:id{/:mode}", (req, res) => lowerthird(req, res, "preset", req.params.id, req.params.mode));
app.get("/api/lowerthird/:kind{/:mode}", (req, res) => lowerthird(req, res, req.params.kind, null, req.params.mode));
app.get("/api/lowerthird-off", (req, res) => { state.show.lowerthird = null; ok(res); });

// Spielervorstellung (gewählter Spieler, großes Insert). Bleibt offen und folgt der Spielerwahl, bis man sie ausschaltet
function vorstellen() {
  const p = selected();
  if (p) state.show.player = { ...p, teamName: state.select.team === "H" ? data.match.team_home : data.match.team_away };
  return !!p;
}
app.get("/api/player{/:mode}", (req, res) => {
  const mode = req.params.mode || "toggle";
  if (mode === "off" || (mode === "toggle" && state.show.player)) state.show.player = null;
  else if (!vorstellen()) return bad(res, "kein Spieler gewählt");
  ok(res);
});

// 7-Meter-Werfen: 5 Würfe je Team, danach paarweise, bis nach gleich vielen Würfen eines führt
function shootoutStand() {
  const n = { H: 0, A: 0 }, tore = { H: 0, A: 0 };
  for (const w of state.shootout) { n[w.team]++; if (w.made) tore[w.team]++; }
  const rest = (t) => Math.max(0, Math.max(5, n.H, n.A) - n[t]); // Würfe, die dem Team noch bleiben
  const winner = tore.H > tore.A + rest("A") ? "H" : tore.A > tore.H + rest("H") ? "A" : null;
  return { H: tore.H, A: tore.A, thrown: n, winner };
}
app.get("/api/shootout/undo", (req, res) => {
  const w = state.shootout.pop();
  if (!w) return bad(res, "noch kein Wurf");
  state.select = { team: w.team, index: 0 };
  picked = false;
  ok(res);
});
app.get("/api/shootout/reset", (req, res) => { state.shootout = []; state.show.shootout = false; picked = false; ok(res); });
app.get("/api/shootout/:team/:result", (req, res) => {
  const t = teamOf(req.params.team), other = t === "H" ? "A" : "H", { thrown, winner } = shootoutStand();
  if (!["goal", "miss"].includes(req.params.result)) return bad(res, "Ergebnis muss goal oder miss sein");
  if (winner) return bad(res, "7-Meter-Werfen ist entschieden");
  const first = state.shootout[0], last = state.shootout[state.shootout.length - 1];
  // Runde 1-5: feste Reihenfolge. Danach darf das beginnende Team wechseln, nur ein Doppeldruck wird abgefangen.
  const gleich = thrown.H === thrown.A;
  if (thrown[t] > thrown[other] || (gleich && first && thrown.H < 5 && first.team !== t) || (gleich && last && last.team === t && nowMs() - last.at < 3000))
    return bad(res, "Das andere Team ist an der Reihe");
  const p = picked && state.select.team === t ? selected() : null;
  state.shootout.push({ team: t, nr: p ? p.nr : null, name: p ? p.last : "", made: req.params.result === "goal", at: nowMs() });
  state.show.shootout = true;
  state.select = { team: other, index: 0 }; // gleich die Spieler des nächsten Teams zeigen
  picked = false;
  ok(res);
});

// Karten (Gelb/Rot) – wirken auf den gewählten Spieler (Dial)
app.get("/api/card/:color{/:mode}", (req, res) => {
  const color = req.params.color === "red" ? "red" : "yellow";
  if (req.params.mode === "off") { clearTimeout(cardTimer); state.show.card = null; return ok(res); }
  const p = selected();
  if (!p) return bad(res, "kein Spieler gewählt");
  const ev = { type: "card", color, team: state.select.team, nr: p.nr, first: p.first, name: p.last, minute: clockLabel() };
  state.events.push(ev);
  state.show.card = ev;
  clearTimeout(cardTimer);
  cardTimer = setTimeout(() => { state.show.card = null; broadcast(); }, CARD_INSERT_MS);
  ok(res, { event: ev });
});

// 2-Minuten-Zeitstrafe: startet für den gewählten Spieler, Dauer an der Spieluhr gemessen (läuft bei Pause mit, da clockMs() nur beim Laufen weiterzählt)
app.get("/api/suspension/start{/:min}", (req, res) => {
  const p = selected();
  if (!p) return bad(res, "kein Spieler gewählt");
  const min = Number(req.params.min || 2);
  const startMs = clockMs();
  const s = { id: suspensionSeq++, team: state.select.team, nr: p.nr, name: p.last, startMs, endMs: startMs + min * 60000 };
  state.suspensions.push(s);
  state.events.push({ type: "suspension", team: s.team, nr: s.nr, name: s.name, minute: clockLabel(), min });
  ok(res, { suspension: s });
});
app.get("/api/suspension/end/:id", (req, res) => {
  const id = Number(req.params.id);
  const i = state.suspensions.findIndex((s) => s.id === id);
  if (i < 0) return bad(res, "Zeitstrafe nicht gefunden");
  state.suspensions.splice(i, 1);
  ok(res);
});

// Konter-Statistik: verwandelt (made) zählt auch als Versuch, miss nur als Versuch
app.get("/api/konter/:team/:action", (req, res) => {
  const t = teamOf(req.params.team);
  const action = req.params.action;
  if (action !== "made" && action !== "miss") return bad(res, "Aktion muss made oder miss sein");
  state.fastbreaks[t].att += 1;
  if (action === "made") state.fastbreaks[t].made += 1;
  ok(res, { fastbreaks: state.fastbreaks });
});
app.get("/api/konter/reset", (req, res) => {
  state.fastbreaks = { H: { made: 0, att: 0 }, A: { made: 0, att: 0 } };
  ok(res, { fastbreaks: state.fastbreaks });
});

// Paraden-Statistik (je Team = Torhüter dieses Teams): gehalten zählt auch als Wurf aufs Tor, miss nur als Wurf
app.get("/api/saves/:team/:action", (req, res) => {
  const t = teamOf(req.params.team);
  const action = req.params.action;
  if (action !== "made" && action !== "miss") return bad(res, "Aktion muss made oder miss sein");
  state.saves[t].shots += 1;
  if (action === "made") state.saves[t].made += 1;
  ok(res, { saves: state.saves });
});
app.get("/api/saves/reset", (req, res) => {
  state.saves = { H: { made: 0, shots: 0 }, A: { made: 0, shots: 0 } };
  ok(res, { saves: state.saves });
});

// Leeres Tor (Team greift ohne Torhüter an) – manuell je Team ein-/ausblenden
app.get("/api/emptygoal/:team{/:mode}", (req, res) => {
  const t = teamOf(req.params.team);
  const mode = req.params.mode || "toggle";
  state.show.emptygoal[t] = mode === "toggle" ? !state.show.emptygoal[t] : mode === "on";
  ok(res, { emptygoal: state.show.emptygoal });
});

// Passives Spiel: Nach dem Vorwarnzeichen bleiben höchstens 4 Pässe. show.passiv = "H" | "A" | null (nur ein Team greift an).
// Endet per Taste, bei einem Tor und beim Setzen einer Halbzeit; der Zähler beginnt jedes Mal bei 0.
const PASSIV_PAESSE = 4;
function passivAus() {
  state.show.passiv = null;
  state.passes = { H: 0, A: 0 };
}
app.get("/api/passiv/:team{/:mode}", (req, res) => {
  const t = teamOf(req.params.team);
  const mode = req.params.mode || "toggle";
  const active = state.show.passiv === t;
  if (mode === "on" || (mode === "toggle" && !active)) {
    if (!active) { passivAus(); state.show.passiv = t; }
  } else if (active) passivAus();
  ok(res, { passiv: state.show.passiv });
});
app.get("/api/passes/:team/plus", (req, res) => {
  const t = teamOf(req.params.team);
  if (state.show.passiv !== t) return bad(res, "zuerst PASSIV für dieses Team einschalten");
  state.passes[t] = Math.min(PASSIV_PAESSE, state.passes[t] + 1);
  ok(res, { passes: state.passes });
});
app.get("/api/passes/:team/reset", (req, res) => {
  const t = teamOf(req.params.team);
  state.passes[t] = 0;
  ok(res, { passes: state.passes });
});

// Wechsel (fliegend, keine Spielunterbrechung nötig – Grafik nur zur Information):
// sub/out (gewählter Spieler geht raus) -> anderen Spieler wählen -> sub/confirm (kommt rein).
let pendingOut = null;
app.get("/api/sub/out", (req, res) => {
  const p = selected();
  if (!p) return bad(res, "kein Spieler gewählt");
  pendingOut = { team: state.select.team, p };
  ok(res, { pendingOut: fmt(p) });
});
app.get("/api/sub/confirm", (req, res) => {
  const pin = selected();
  if (!pendingOut) return bad(res, "zuerst Spieler 'raus' wählen (/api/sub/out)");
  if (!pin || state.select.team !== pendingOut.team) return bad(res, "Spieler 'rein' muss aus demselben Team sein");
  const pair = { out: { nr: pendingOut.p.nr, name: pendingOut.p.last }, in: { nr: pin.nr, name: pin.last } };
  const cur = state.show.sub;
  const minute = clockLabel();
  state.events.push({ type: "sub", team: pendingOut.team, minute, ...pair });
  if (cur && cur.team === pendingOut.team) state.show.sub = { ...cur, pairs: [...cur.pairs, pair], run: cur.run + 1 };
  else state.show.sub = { team: pendingOut.team, minute, pairs: [pair], run: (cur ? cur.run : 0) + 1 };
  clearTimeout(subTimer);
  subTimer = setTimeout(() => { state.show.sub = null; broadcast(); }, SUB_INSERT_MS);
  pendingOut = null;
  ok(res, { sub: state.show.sub });
});
app.get("/api/sub/cancel", (req, res) => { pendingOut = null; ok(res); });
app.get("/api/sub/hide", (req, res) => { clearTimeout(subTimer); state.show.sub = null; ok(res); });

// Endstand / Halbzeit: fulltime/final | fulltime/half | fulltime/off
app.get("/api/fulltime{/:mode}", (req, res) => {
  const mode = req.params.mode || "final";
  if (mode === "off" || (state.show.fulltime && state.show.fulltime.kind === mode)) state.show.fulltime = null;
  else state.show.fulltime = { kind: mode === "half" ? "half" : "final", startedAt: nowMs() };
  ok(res);
});

// Ergebnis-Tabelle und Social-Balken: results/<ID>{/on|off}, social/<ID>{/on|off}; erneut senden = ausblenden
function simpleToggle(key, list, label) {
  app.get(`/api/${key}/:id{/:mode}`, (req, res) => {
    const item = list().find((x) => x.id.toLowerCase() === req.params.id.toLowerCase());
    const cur = state.show[key];
    if (req.params.mode === "off" || (cur && item && cur.id === item.id && req.params.mode !== "on")) state.show[key] = null;
    else if (item) state.show[key] = item;
    else return bad(res, `${label} nicht gefunden`);
    ok(res);
  });
}
simpleToggle("results", () => data.results, "Ergebnis-Tabelle");
simpleToggle("social", () => data.social, "Social-Balken");
simpleToggle("statkarte", () => data.statcards, "Statistik-Karte");

// Alles ausblenden (Panik-Taste)
app.get("/api/hide-all", (req, res) => {
  clearTimeout(scorebugIntroTimer);
  clearTimeout(goalTimer);
  clearTimeout(cardTimer);
  clearTimeout(sevenmTimer);
  clearTimeout(subTimer);
  Object.assign(state.show, {
    scorebug: false, scorebugIntro: false, lineupH: false, lineupA: false, referees: false,
    lowerthird: null, player: null, card: null, timeout: null, sevenm: null, goal: null,
    sub: null, fulltime: null, results: null, social: null, statkarte: null,
    konter: false, lastgoal: false, paraden: false, timeoutStats: false,
    emptygoal: { H: false, A: false }, passiv: null,
    topscorers: false, goaltimeline: null, halftimeStats: false, attackchart: null, goalswindow: false,
    finalStats: false, shootout: false,
  });
  ok(res);
});

// Neues Spiel: alles auf Anfang (der Hashtag bleibt). Ein Neustart allein setzt nichts mehr zurück.
app.get("/api/game/new", (req, res) => {
  [scorebugIntroTimer, goalTimer, cardTimer, sevenmTimer, subTimer].forEach(clearTimeout);
  const n = Number(data.match.timeouts_je_team || 3);
  Object.assign(state, structuredClone(NEUES_SPIEL), { hashtag: state.hashtag, timeouts: { H: n, A: n } });
  pendingOut = null;
  picked = false;
  introPending = true;
  ok(res);
});

// Hashtag für die rotierende Scorebug-Kopfzeile (Halbzeit/Spieltag/Spielort/Hashtag, je 30s) – frei von Hand gesetzt
app.get("/api/hashtag{/:value}", (req, res) => {
  state.hashtag = req.params.value || "";
  ok(res, { hashtag: state.hashtag });
});

// Grist neu laden
app.get("/api/reload", async (req, res) => {
  try { await loadData(); ok(res, { hinweise }); } catch (e) { bad(res, e.message); }
});

// ------------------------------------------------------------------ Start
(async () => {
  await loadData();
  loadState();
  if (grist.POLL_SEC > 0) {
    setInterval(async () => {
      try { await loadData(); broadcast(); pushCompanion(); }
      catch (e) { console.error("Grist-Abfrage fehlgeschlagen:", e.message); }
    }, grist.POLL_SEC * 1000);
  }
  setInterval(() => {
    if (!state.clock.running) return;
    // Die Handball-Uhr kennt keine Nachspielzeit: sie bleibt am Ende jeder Halbzeit exakt stehen.
    // Nach der 2. Halbzeit und nach der Verlängerung erscheint zusätzlich der Endstand, ausser ein K.-o.-Spiel steht unentschieden.
    // Die Halbzeit-Grafik blendet die Regie selbst ein.
    if (clockMs() >= clockEndMs()) {
      state.clock.baseMs = clockEndMs();
      state.clock.running = false;
      state.clock.startedAt = null;
      const offen = data.match.ko && state.score.H === state.score.A;
      if (state.clock.half % 2 === 0 && !offen && !(state.show.fulltime && state.show.fulltime.kind === "final")) {
        state.show.fulltime = { kind: "final", startedAt: nowMs() };
        state.show.scorebugIntro = true;
        clearTimeout(scorebugIntroTimer);
        scorebugIntroTimer = setTimeout(() => { state.show.scorebugIntro = false; broadcast(); }, SCOREBUG_INTRO_MS);
      }
      broadcast(); // "state", damit auch die Steuerung den Stopp sofort zeigt
      pushCompanion();
      return;
    }
    broadcast("tick");
  }, 1000);
  server.listen(PORT, () => console.log(`Grafiken: http://localhost:${PORT}/  (OBS-Browserquelle 1920x1080)  Steuerung: http://localhost:${PORT}/control.html`));
})();
