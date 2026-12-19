# oGraf-Handball

Mein Herzensprojekt: ein Tool rund um Handball – Statistiken, Grafiken/Overlays und Steuerung für Live-Übertragungen.

## Status

🚧 Tech-Stack steht (analog [oGraf-Fussball-BL](https://github.com/ThommiTechnik2/oGraf-Fussball-BL)), Funktionsumfang folgt

## Tech-Stack

Node.js-Server (Express) + Excel (`exceljs`) als Redaktionssystem + transparente OBS-Browserquelle + Steuerung per Browser/Stream Deck/Companion (HTTP), live synchronisiert über WebSockets (`ws`), `chokidar` für automatisches Neuladen bei Excel-Änderungen.

```
npm install
npm start        # http://localhost:3000/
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

- [x] Tech-Stack anlegen (Node/Express, Excel, OBS-Overlay, WebSocket-Sync)
- [ ] Datenmodell vervollständigen (Spieler, Kader, Statistiken, Strafzeiten-Timer)
- [ ] Excel-Vorlage (`data/match.xlsx`) analog Fußball-Projekt
- [ ] Grafik-/Overlay-Layouts (Scorebug, Aufstellung, Bauchbinden, Strafzeiten-Anzeige)
- [ ] Steuerseite (`control.html`)
- [ ] Controller inkl. Stream Deck Integration *(geplant nach Abschluss des Fußball-Projekts)*

## Projektverknüpfung

Die Steuerungs-Komponente (Controller, Stream Deck) wird analog zum parallel laufenden Fußball-Projekt umgesetzt, sobald dieses abgeschlossen ist.

## Lizenz

_Noch offen._
