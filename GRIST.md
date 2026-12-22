# Grist als Datenquelle

Grist ist bei diesem Projekt die primäre Datenquelle (kein Excel-Zwischenschritt). Design, Spiel, Spieler, Staff, Bauchbinden, Ergebnisse, Social und Automatik kommen aus Grist-Tabellen. Ist Grist nicht erreichbar oder fehlt eine Tabelle, bleibt der jeweilige Bereich leer (Meldung im Terminal) – es gibt (noch) keine Excel-Datei als Fallback.

## Einrichten (einmalig)

Dokument-ID kommt in eine Datei **in deinem Benutzerordner**, nicht in den Projektordner (der wird von Git mitgenommen):

```
cp grist.example.json ~/.handball-grist.json
chmod 600 ~/.handball-grist.json
```

Inhalt der Datei (JSON):

| Feld | Bedeutung | Standard |
|---|---|---|
| `doc` | Dokument-ID (langer Code in der Grist-Adresse nach `/doc/` bzw. `/o/docs/`) | – (ohne: Grist aus) |
| `url` | Adresse des Grist-Servers | `http://localhost:8484` |
| `table` | Tabellen-ID (nicht der Seitenname); ohne Angabe wird sie automatisch gefunden | automatisch |
| `pollSec` | alle n Sekunden neu laden (0 = nur bei Bedarf) | `0` |
| `key` | API-Schlüssel (nur falls abweichend vom gemeinsamen Schlüssel, siehe unten) | – |

**API-Schlüssel:** Steht nicht in dieser Datei, sondern in `~/.grist_api_key` (eine Datei, die nur den Schlüssel enthält) – einmal pro Rechner, gilt für alle oGraf-Projekte, die denselben Grist-Account nutzen:

```
echo "DEIN-API-SCHLÜSSEL" > ~/.grist_api_key
chmod 600 ~/.grist_api_key
```

Gleichnamige Umgebungsvariablen (`GRIST_DOC`, `GRIST_KEY`, `GRIST_URL`, `GRIST_TABLE`, `GRIST_POLL_SEC`) haben Vorrang vor den Dateien, z. B. für einen Test:

```
GRIST_KEY=anderer-schlüssel npm start
```

Gesucht wird die Konfigurationsdatei in dieser Reihenfolge: `$GRIST_CONFIG`, `~/.handball-grist.json`, `./grist.local.json` (steht in `.gitignore`). Der Schlüssel: `GRIST_KEY`, Feld `key` in der Konfigurationsdatei, sonst `~/.grist_api_key`.

## Einmalige Einrichtung: Tabellen anlegen

```
node tools/grist-import.js --probe   # nur anzeigen, was passieren würde
node tools/grist-import.js           # legt fehlende Tabellen an, mit Beispielzeilen
```

Vorhandene Tabellen werden nie überschrieben oder ergänzt. Zum Neuanlegen: Tabelle in Grist löschen, Skript erneut laufen lassen. Die Beispiel-Spieler (Tim Beispiel / Nik Muster) und Beispielwerte in Design/Spiel einfach überschreiben.

## Tabellen in Grist

| Tabelle | Inhalt |
|---|---|
| Vereine | alle Vereine der Liga: Name, Kürzel, Liga, Farbe, Logo, Trainer |
| Kader | alle Spieler dieser Vereine, mit Status für den Spieltag |
| Spieltag | Auswahl von Heim und Gast (nur die erste Zeile zählt) |
| Design | Farben, Schriften, Timing, Positionen, Logo-Pfade (Schlüssel/Wert) |
| Spiel | Teams, Kürzel, Farben, Schiedsrichter, Kommentator, Reporter (Schlüssel/Wert) |
| Spieler | eine Zeile pro Spieler (Team H/A, Nr, Name, Position, Start-Sieben, Kapitän, Foto, Stats, 7m, Zeitstrafen) |
| Staff | Trainer und weitere Personen |
| Bauchbinden | Presets mit 1–4 Namen/Funktionen + optional Logo |
| Ergebnisse | Ergebnis-Tabellen, eine Zeile pro Spiel; Zeilen mit gleicher ID bilden eine Tabelle, ohne Tore erscheint „–:–“ |
| Social | Social-Balken, 1–2 Zeilen; Icon: `web`, `instagram`, `video`, `mail`, `hashtag` oder Bilddatei in `data/` bzw. URL |
| Automatik | Regeln: Grafik bei bestimmter Spielminute ein-/ausblenden |

## Spieltag vorbereiten

1. Seite **Spieltag** öffnen, oben **Heim** und **Gast** auswählen. Darunter erscheinen nur noch die Kader dieser beiden Vereine.
2. Bei jedem Spieler den **Status** setzen: `Start`, `Bank` oder `nicht dabei`. Ohne Status gilt „nicht dabei“.
   Der Status bleibt vom letzten Spiel stehen.
3. In der Steuerung **Grist neu laden**. Sie meldet Auffälligkeiten, z. B. 6 statt 7 auf Start, fehlende oder doppelte Nummern.

Aus `Vereine` kommen Name, Kürzel, Farbe, Logo und Trainer. Diese Angaben haben Vorrang vor `Spiel`, `Design` und `Staff`; ohne Farbe gilt die aus `Design`.
**Frauen** (in `Spieltag`) anhaken: Die Grafiken zeigen dann „Kapitänin“, „Top-Torschützinnen“ und „Paraden“. **K.-o.-Spiel** (in `Spieltag`) anhaken: Bei Unentschieden erscheint nach 60:00 und 70:00 nicht von selbst der Endstand. **Trainer-Rolle** (in `Vereine`): `Trainer` oder `Trainerin`.
Ist auf einer Seite kein Verein gewählt, gelten dort wie bisher `Spiel`, `Design`, `Staff` und `Spieler`.

In `Kader` ist **Jahrgang** das Geburtsjahr, die Vorstellung zeigt es statt des Alters. **Erfolge** erscheint in der Vorstellung, höchstens drei Zeilen. Umbruch in der Zelle mit Shift+Enter.
Die Spalte **Seite** ist eine Formel für den Filter, nicht ändern.

## Spalten in `Spieler`

Gefunden werden die Spalten über ihre **Beschriftung** (Groß-/Kleinschreibung und Bindestriche egal): Team, Nummer (oder Nr), Nachname, Vorname, Position, Start-Sieben (oder Startelf), Kapitän, Foto, Alter, Spiele, Tore, Siebenmeter, Zeitstrafen.

- **Team**: `H` = Heim, `A`/`G` = Gast
- **Position** (Handball): `TW` (Torwart), `RL`/`RM`/`RR` (Rückraum links/Mitte/rechts), `LA`/`RA` (Außen links/rechts), `KM` (Kreisläufer); englische Kürzel (`GK`, `LB`, `CB`, `RB`, `LW`, `RW`, `PV`) werden ebenfalls erkannt
- **Start-Sieben**: die 7 auf der Fläche (6 Feldspieler + 1 Torwart), als Häkchen (Ja/Nein) oder Text (`J`, `X`, `1`)
- **Kapitän**: wie Start-Sieben, Häkchen oder Text

Zeilen ohne Nach- und Vornamen werden ausgelassen.

## Prüfen

```
node tools/grist-check.js
```

Meldet Anzahl je Team, Start-Sieben (7?), genau ein Torwart und **unbekannte Positionen** (die Grafik würde sie sonst still irgendwo platzieren).

## Neu laden

`http://localhost:3001/api/reload` lädt Grist neu (auch als Taste in Companion vorzusehen). Mit `GRIST_POLL_SEC` (z. B. 5) geht es automatisch, aber dann kann ein Eintrag mitten in der Sendung in der Grafik landen.
