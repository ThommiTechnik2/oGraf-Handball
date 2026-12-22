# oGraf-Handball

Mein Herzensprojekt: ein Tool rund um Handball – Statistiken, Grafiken/Overlays und Steuerung für Live-Übertragungen.

## Status

Grafiken, Steuerung, Grist-Anbindung und Companion-Seiten für das Stream Deck XL sind gebaut und in Erprobung, bisher mit Beispieldaten.

## Tech-Stack

Node.js-Server (Express) + **Grist** als Redaktionssystem (Design, Spiel, Spieler, Staff, Bauchbinden, Ergebnisse, Social, Automatik – siehe [GRIST.md](GRIST.md)) + transparente OBS-Browserquelle + Steuerung per Browser/Stream Deck/Companion (HTTP), live synchronisiert über WebSockets (`ws`).

```
npm install
cp grist.example.json ~/.handball-grist.json   # Dokument-ID + API-Schlüssel eintragen
PORT=3001 npm start                             # http://localhost:3001/
npm run grist:check                             # Spielerdaten aus Grist prüfen
```

Ohne `PORT` startet der Server auf 3000. Dieser Port ist hier durch die oGraf-Render-Ausgabe belegt, deshalb 3001.

| Ordner | Inhalt |
|---|---|
| `public/` | Bisherige Grafikseite (`index.html`), oGraf-Host (`host.html`, Datenzuordnung in `host-daten.js`) und Steuerung (`control.html`) |
| `ograf/look-1/` | Alle Grafiken als oGraf-Komponenten nach EBU OGraf v1 (ein Look pro Unterordner) |
| `companion/` | Konfiguration für Stream Deck XL, siehe [Anleitung](companion/LIESMICH.md) |
| `casparcg/` | Key/Fill über SDI, 2 Kanäle 1080p50, siehe [Anleitung](casparcg/LIESMICH.md) |
| `tools/` | Grist-Tabellen anlegen und prüfen |

## Grafiken

- **Spielstand:** Scorebug mit Uhr, Torschütze, Karten, Zeitstrafen, 7-Meter, 7-Meter-Werfen, Timeout mit Statistik, leeres Tor, passives Spiel mit Passzähler, Konter, Paraden, Zeit seit letztem Tor
- **Spieler:** Aufstellung, Vorstellung, Wechsel, Statistikkarten
- **Bauchbinden:** Spieler, Kommentator, Experte, Reporter, Schiedsrichter, freie Einträge aus Grist
- **Vollbild:** Halbzeit- und Endstand, Halbzeit- und Endstatistik, Top-Torschützen, Tor-Verteilung, Angriffsauswertung
- **Weitere:** Ergebnisse, Social

### oGraf-Komponenten (EBU OGraf v1)

Jede Grafik in `ograf/look-1/` besteht aus einem Manifest (`*.ograf.json`) und einer Web Component (`*.mjs`). `basis.mjs` und `vollbild.mjs` sind gemeinsame Grundlagen und müssen beim Weitergeben dabei sein. `http://localhost:3001/host.html` lädt die Komponenten aus `ograf/look-1/` (mit `?look=...` ein anderer Unterordner, für künftige weitere Looks) und steuert sie nach dem Spielstand, bedient wird wie gewohnt über `control.html` oder Companion. Die bisherige Seite `http://localhost:3001/` sieht gleich aus und bleibt vorerst bestehen. In OBS nur eine von beiden verwenden.

## Handball-Regeln – Eckpunkte fürs Datenmodell

(Stand IHF Rules of the Game, Edition 1. Juli 2025)

- Team: 7 Spieler auf der Fläche (6 Feldspieler + 1 Torwart), Kader bis 14/16
- Spielzeit: 2 × 30 Minuten (Jugend ggf. kürzer), Halbzeitpause; Uhr stoppt bei jedem Pfiff
- Strafen: Gelbe Karte (Verwarnung) → 2-Minuten-Zeitstrafe → Rote Karte (Disqualifikation); seit 1.7.2025 auch 2-Minuten statt Rot bei Kopftreffer des Torwarts im Zusammenhang mit einem 7-Meter
- 7-Meter-Wurf statt Elfmeter
- 3 Team-Time-outs je 1 Minute pro Team und Spiel
- Passives Spiel, Ballbesitz-Anzeige

## Offen

- [ ] Mit echten Spielerdaten und Fotos aus Grist prüfen (`npm run grist:check`)
- [ ] CasparCG-Ausgabe auf DeckLink-Hardware testen

Kanal 2 in der CasparCG-Config ist Reserve für eine spätere zweite Ebene (eigenes Key/Fill-Paar).

## Steuerung

`http://localhost:3001/control.html` (Browser, auch Tablet): Spielstand mit Torschütze, Uhr, 7-Meter, Spielerauswahl, Karten (Gelb/Rot), 2-Minuten-Zeitstrafen mit Live-Countdown, Team-Time-outs (3 je Team), Wechsel, Bauchbinden-Presets, Ergebnisse, Social. Alle Aktionen auch per HTTP GET unter `/api/...` (für Bitfocus Companion „Generic HTTP"), z. B. `score/H/1`, `goal/H`, `clock/start`, `suspension/start`, `timeout/H`, `card/yellow`. Companion/Stream Deck laufen parallel zur Browser-Steuerung.

Der Spielstand wird laufend in `state/` gesichert und nach einem Neustart wiederhergestellt. Bis 10 Minuten Ausfall läuft alles nahtlos weiter (auch die Uhr), bis 6 Stunden bleiben Spielstand und Statistik erhalten (Uhr steht, Grafiken aus), danach startet der Server bei 0:0. Vor jedem Spiel in der Steuerung **Neues Spiel** drücken.

Anders als im Fußball-Projekt gibt es keine Nachspielzeit-Anzeige – die Handball-Uhr stoppt bei jedem Pfiff (Pause-Taste), statt am Ende Zusatzzeit zu addieren. Bei 30:00 und 60:00 (Länge aus `halbzeit_min` in Grist) bleibt sie von selbst stehen.

**Anpfiff mit dem Scorebug:** Steht die Uhr bei 0:00 oder 30:00, startet sie beim Einblenden des Scorebugs von selbst. Nach Ablauf der 1. Halbzeit wird dabei auch die 2. Halbzeit gesetzt. Bei jeder anderen Zeit, bei 60:00 und in der Verlängerung bleibt die Uhr unverändert. Ausblenden stoppt sie nicht.

**Verlängerung:** Nach 60:00 „Verl. 1. HZ“ drücken, die Uhr läuft von 60:00 bis 65:00, danach „Verl. 2. HZ“ bis 70:00 (Länge aus `verlaengerung_min`, Standard 5). Bei Pokalspielen in Grist **K.-o.-Spiel** anhaken, dann erscheint bei Unentschieden nicht von selbst der Endstand. Eine zweite Verlängerung gibt es noch nicht, die Tor-Verteilung zeigt nur die reguläre Spielzeit.

**7-Meter-Werfen:** Spieler wählen, dann „Tor“ oder „Verfehlt“ beim jeweiligen Team. Fünf Würfe je Team, danach paarweise bis zur Entscheidung, die der Server selbst erkennt. Der Spielstand bleibt unverändert, das Ergebnis steht auf den Vollbild-Karten zum Spielende dabei. Den Endstand blendet die Regie selbst ein.

## 📄 Nutzung & Lizenz / Usage & License

**Deutsch:**

Alle Rechte vorbehalten (All Rights Reserved).

Du bist herzlich eingeladen, Dir den Code anzusehen, Dich inspirieren zu lassen oder mir Feedback zu geben! Falls Du das Projekt oder Teile davon für eigene Zwecke nutzen, kopieren oder weiterentwickeln möchtest, schreib mir bitte vorher kurz – ich gebe den Code nach Absprache gerne frei.

**English:**

All Rights Reserved.

You are very welcome to look through the code, draw inspiration from it, or share your thoughts! However, if you would like to use, copy, or build upon this project (or parts of it) for your own purposes, please reach out and ask me first – I am happy to share it upon request.

## 🤝 Feedback & Beiträge / Feedback & Contributions

**Deutsch:**

Ich freue mich sehr über konstruktive Kritik, Verbesserungsvorschläge oder Hinweise auf Fehler:

- **Bugs & Ideen:** Erstelle gerne einfach ein [Issue](https://github.com/ThommiTechnik2/oGraf-Handball/issues) direkt hier auf GitHub.
- **Nutzungsanfragen:** Erstelle bitte ebenfalls ein [Issue](https://github.com/ThommiTechnik2/oGraf-Handball/issues).

**English:**

I greatly appreciate constructive criticism, suggestions for improvement, or bug reports:

- **Bugs & Ideas:** Feel free to open an [Issue](https://github.com/ThommiTechnik2/oGraf-Handball/issues) directly here on GitHub.
- **Usage Requests:** Please open an [Issue](https://github.com/ThommiTechnik2/oGraf-Handball/issues) as well.
