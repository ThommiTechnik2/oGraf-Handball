const path = require('path');
const express = require('express');
const chokidar = require('chokidar');
const { WebSocketServer } = require('ws');
const grist = require('./grist.js');

const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');

// Grundzustand, angelehnt an die Handball-Regeln (IHF, Edition 1.7.2025):
// - 7 Spieler pro Team auf der Fläche (6 Feld + 1 Torwart)
// - 2 x 30 Minuten, Uhr stoppt bei jedem Pfiff
// - Strafen: Gelb -> 2-Minuten-Zeitstrafe -> Rot
// - 7-Meter-Wurf statt Elfmeter
// - 3 Team-Time-outs je 1 Minute pro Team und Spiel
let state = {
  teams: { H: { name: 'Heim', score: 0, timeoutsLeft: 3 }, A: { name: 'Gast', score: 0, timeoutsLeft: 3 } },
  clock: { running: false, seconds: 0, half: 1 },
  suspensions: [], // { team, nr, untilSeconds }
  activeGraphics: [],
  players: [],
  rows: {}, // Design, Spiel, Staff, Bauchbinden, Ergebnisse, Social, Automatik, ...
};

// Grist ist die primäre Datenquelle (siehe GRIST.md). Ohne GRIST_DOC/GRIST_KEY
// bleibt players/rows leer, bis eine Excel-Variante als Fallback existiert.
async function loadFromGrist() {
  if (!grist.enabled) {
    console.log('Grist nicht konfiguriert (GRIST_DOC/GRIST_KEY fehlen oder ~/.handball-grist.json) – Spieler-/Tabellendaten bleiben leer.');
    return;
  }
  try {
    state.players = await grist.loadPlayers();
    state.rows = await grist.loadRows();
    console.log(`Grist geladen: ${state.players.length} Spieler, Tabellen: ${Object.keys(state.rows).join(', ') || '(keine)'}`);
  } catch (e) {
    console.error('Grist-Laden fehlgeschlagen:', e.message);
  }
}

const app = express();
app.use(express.static(path.join(__dirname, 'public')));
app.use('/ograf', express.static(path.join(__dirname, 'ograf')));

app.get('/api/state', (req, res) => res.json(state));

app.get('/api/reload', async (req, res) => {
  await loadFromGrist();
  broadcast();
  res.json({ ok: true, players: state.players.length, tables: Object.keys(state.rows) });
});

app.get('/api/score/:team/:delta', (req, res) => {
  const { team, delta } = req.params;
  if (state.teams[team]) {
    state.teams[team].score = Math.max(0, state.teams[team].score + parseInt(delta, 10));
    broadcast();
  }
  res.json(state);
});

app.get('/api/clock/:action', (req, res) => {
  const { action } = req.params;
  if (action === 'start') state.clock.running = true;
  if (action === 'pause') state.clock.running = false;
  broadcast();
  res.json(state);
});

const server = app.listen(PORT, () => {
  console.log(`Handball-Grafiken laufen auf http://localhost:${PORT}/`);
});

const wss = new WebSocketServer({ server });
function broadcast() {
  const payload = JSON.stringify(state);
  wss.clients.forEach((client) => {
    if (client.readyState === 1) client.send(payload);
  });
}

loadFromGrist();
if (grist.POLL_SEC > 0) {
  setInterval(() => loadFromGrist().then(broadcast), grist.POLL_SEC * 1000);
}

// Platzhalter: data/match.xlsx könnte später (analog oGraf-Fussball) via exceljs
// als Fallback eingelesen werden; chokidar beobachtet den Ordner schon dafür.
chokidar.watch(DATA_DIR, { ignoreInitial: true }).on('change', () => {
  console.log('Änderung in data/ erkannt – Excel-Fallback ist noch nicht implementiert.');
});
