# Companion-Konfiguration – Stream Deck XL

`Handball.companionconfig` ist für Companion ab 5.1.3 (getestet auch mit 5.2.0) und ein Stream Deck XL (8x4).
Anpassen am besten direkt in Companion und danach wieder hierhin exportieren.

`companion_konfig.py` hat die erste Version erzeugt. Er schreibt nach `Handball_generiert.companionconfig`,
damit ein eigener Export nicht überschrieben wird.

## Importieren

**Achtung:** Der Import ersetzt alle Seiten, Trigger, Variablen und Verbindungen in Companion.
Vorher unter *Import / Export* den aktuellen Stand exportieren.

1. *Import / Export → Import*, Datei `Handball.companionconfig` wählen.
2. *Full Import*: Buttons, Triggers, Custom Variables und Connections importieren,
   Surfaces und Settings unverändert lassen.
3. Grafik-Server starten: `PORT=3001 npm start`

Nur eine einzelne Seite übernehmen (eigene Änderungen auf den anderen Seiten bleiben erhalten): beim Import statt
*Full Import* die Seite auswählen, als Ziel dieselbe Seitennummer nehmen und die Verbindung *Handball* zuordnen.

Anderer Rechner oder Port: *Connections → Handball → Base URL* ändern (nur dort).

## Seiten

Die unterste Reihe ist auf jeder Seite gleich: Seitenwechsel und ALLES AUS (0,6 s halten).

| Nr | Seite | Inhalt |
|---|---|---|
| 1 | Spiel | Spielstand, Uhr, Halbzeit setzen (1 s halten), Scorebug, Timeout, leeres Tor |
| 2 / 3 | Heim / Gast | 16 Spieler; Tor, 7M-Tor, 2 Minuten, Gelb, Rot, Bauchbinden |
| 4 | Bauchbinden | Kommentator, Experte, Reporter, Schiedsrichter, 16 Presets aus Grist |
| 5 | Grafik | Aufstellungen, Tore der letzten Minuten, aus Grist: 4 Social, 8 Ergebnisse, 8 Statistikkarten; Grist neu laden |
| 6 | Ablauf | Halbzeit und Spielende von links nach rechts; jede Taste blendet die vorherige Grafik aus; NEUES SPIEL (2 s halten) setzt alles auf Anfang; Verlängerung 1. / 2. HZ setzen (1 s halten) |
| 7 | Statistik | Konter und Paraden zählen und zeigen; passives Spiel mit Passzähler; letzte Zeitstrafe löschen |
| 8 | Spieler-Grafik | Spieler des gewählten Teams; Vorstellung, Wechsel, 7-Meter verfehlt. Erreichbar über SPIELER-GRAFIK ▶ auf Seite 2 und 3 |
| 9 | 7-Meter-Werfen | Spieler des gewählten Teams; Tor / Verfehlt je Team, letzten Wurf zurück, Anzeige. Erreichbar über 7-METER-WERFEN ▶ auf Seite 6 |

Farben: hellrot = auf Sendung, orange = an, aber unsichtbar (meist ist der Scorebug aus), blau = Heim, violett = Gast, türkis = gewählter Spieler, braun = aktuelle Seite.

**Tor mit Schütze:** Teamseite → Spieler → TOR. Beim Wechsel auf eine Teamseite ist immer der erste Spieler gewählt.
KORREKTUR +1 auf der Seite Spiel ändert nur die Zahl, ohne Namen und ohne Statistik.

**Vorstellung (Seite 8):** Spieler → VORSTELLUNG, nochmal drücken blendet aus. Solange sie offen ist, wechselt sie mit jedem gewählten Spieler,
auch wenn man ihn auf Seite 2, 3 oder 9 wählt. TEAM ▶ allein ändert sie nicht, erst der nächste Spieler.

**Streifen unter dem Spielstand:** Konter, Paraden, letztes Tor und Tore letzte Minuten lösen sich gegenseitig ab und brauchen den Scorebug.

**Passives Spiel (Seite 7):** PASSIV blendet „PASSIV · 0/4 PÄSSE“ ein, PASS + zählt bis 4. Weg geht es mit PASSIV, bei einem Tor
oder wenn das andere Team PASSIV bekommt. PASS + wirkt nur, solange PASSIV für das Team an ist.

**Wechsel (Seite 8):** Spieler → WECHSEL RAUS (Spieler wird dunkelrot) → Einwechsler → WECHSEL REIN.
REIN ist erst grün und wirksam, wenn ein anderer Spieler gewählt ist. Die Grafik geht nach 8 Sekunden von selbst weg.

**7-Meter-Werfen (Seite 9):** Spieler → TOR oder VERFEHLT. Danach erscheinen von selbst die Spieler des anderen Teams.
Ohne gewählten Spieler zählt der Wurf auch, aber ohne Namen.

## Technik

Ein Trigger holt jede Sekunde und nach jedem Tastendruck `/api/state` in die Variable `hb_state`.
Beispiel für eigene Tasten: `jsonpath($(custom:hb_state), '$.score.H')`.
Texte in Ausdrücken mit `concat(...)` verbinden, `+` rechnet nur mit Zahlen.
