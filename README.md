# oGraf-Handball

Mein Herzensprojekt: ein Tool rund um Handball – Statistiken, Grafiken/Overlays und Steuerung für Live-Übertragungen.

## Status

🚧 Tech-Stack steht (analog [oGraf-Fussball-BL](https://github.com/ThommiTechnik2/oGraf-Fussball-BL)), Funktionsumfang folgt

## Tech-Stack

Node.js-Server (Express) + **Grist** als Redaktionssystem (Design, Spiel, Spieler, Staff, Bauchbinden, Ergebnisse, Social, Automatik – siehe [GRIST.md](GRIST.md)) + transparente OBS-Browserquelle + Steuerung per Browser/Stream Deck/Companion (HTTP), live synchronisiert über WebSockets (`ws`).

```
npm install
cp grist.example.json ~/.handball-grist.json   # Dokument-ID + API-Schlüssel eintragen
npm start                                       # http://localhost:3000/
npm run grist:check                             # Spielerdaten aus Grist prüfen
```

## Handball-Regeln – Eckpunkte fürs Datenmodell

(Stand IHF Rules of the Game, Edition 1. Juli 2025)

- Team: 7 Spieler auf der Fläche (6 Feldspieler + 1 Torwart), Kader bis 14/16
- Spielzeit: 2 × 30 Minuten (Jugend ggf. kürzer), Halbzeitpause; Uhr stoppt bei jedem Pfiff
- Strafen: Gelbe Karte (Verwarnung) → 2-Minuten-Zeitstrafe → Rote Karte (Disqualifikation); seit 1.7.2025 auch 2-Minuten statt Rot bei Kopftreffer des Torwarts im Zusammenhang mit einem 7-Meter
- 7-Meter-Wurf statt Elfmeter
- 3 Team-Time-outs je 1 Minute pro Team und Spiel
- Passives Spiel, Ballbesitz-Anzeige

## Ideen / Roadmap

- [x] Tech-Stack anlegen (Node/Express, OBS-Overlay, WebSocket-Sync)
- [x] Grist als primäre Datenquelle anbinden (`grist.js`, `GRIST.md`, `tools/grist-check.js`, `tools/grist-import.js`)
- [x] Controller/Steuerseite (`control.html`) inkl. Stream-Deck/Companion-taugliche HTTP-API: Spielstand, Uhr, 7-Meter, Zeitstrafen-Timer, Team-Time-outs, Karten, Wechsel, Bauchbinden, Ergebnisse/Social
- [ ] Grist-Dokument mit den Tabellen aus [GRIST.md](GRIST.md) anlegen (Design, Spiel, Spieler, …) – `node tools/grist-import.js`
- [ ] Datenmodell/Tests mit echten Daten verifizieren (`npm run grist:check`)
- [ ] Grafik-/Overlay-Layouts (Scorebug, Aufstellung, Bauchbinden, Zeitstrafen-Anzeige) – Design-Referenz folgt aus `REFERENZ/`
- [ ] Bitfocus-Companion-Seite mit Tasten-/Dial-Belegung (analog Fußball-Projekt)

## Steuerung

`http://localhost:3000/control.html` (Browser, auch Tablet): Spielstand mit Torschütze, Uhr, 7-Meter, Spielerauswahl, Karten (Gelb/Rot), 2-Minuten-Zeitstrafen mit Live-Countdown, Team-Time-outs (3 je Team), Wechsel, Bauchbinden-Presets, Ergebnisse, Social. Alle Aktionen auch per HTTP GET unter `/api/...` (für Bitfocus Companion „Generic HTTP"), z. B. `score/H/1`, `goal/H`, `clock/start`, `suspension/start`, `timeout/H`, `card/yellow`. Companion/Stream Deck laufen parallel zur Browser-Steuerung.

Der Spielstand wird laufend in `state/` gesichert und nach einem Neustart wiederhergestellt. Bis 10 Minuten Ausfall läuft alles nahtlos weiter (auch die Uhr), bis 6 Stunden bleiben Spielstand und Statistik erhalten (Uhr steht, Grafiken aus), danach startet der Server bei 0:0. Vor jedem Spiel in der Steuerung **Neues Spiel** drücken.

Anders als im Fußball-Projekt gibt es keine Nachspielzeit-Anzeige – die Handball-Uhr stoppt bei jedem Pfiff (Pause-Taste), statt am Ende Zusatzzeit zu addieren. Bei 30:00 und 60:00 (Länge aus `halbzeit_min` in Grist) bleibt sie von selbst stehen.

## Lizenz

_Noch offen._
