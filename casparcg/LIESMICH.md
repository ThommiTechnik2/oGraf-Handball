# CasparCG: zwei Kanäle, 1080p50, Key + Fill

CasparCG (ab 2.4) spielt die Grafikseite des Handball-Servers über DeckLink auf SDI aus.
Bedient wird alles wie bisher über die Steuerung oder Companion.

| Anschluss | Gerät | Signal |
|---|---|---|
| SDI 1 | 1 | Kanal 1 Fill |
| SDI 2 | 2 | Kanal 1 Key |
| SDI 3 | 3 | Kanal 2 Fill |
| SDI 4 | 4 | Kanal 2 Key |
| REF | – | Studio-Referenz |

Beide Kanäle zeigen dieselbe Seite. Für einen anderen Inhalt die Adresse bei `<producer id="10">` ändern.

## Einrichten

1. Desktop Video Setup: vier einzelne Anschlüsse als Ausgang wählen, Rechner neu starten.
2. 1080p50 braucht 3G-SDI. Bei Bildproblemen am Mischer dort Level A/B prüfen.
3. Mischer: Linear Key, **Shaped** (der Fill ist bereits mit dem Alpha verrechnet). Dunkle Säume heissen meist: falsch eingestellt.

## Starten

1. Handball-Server: `PORT=3001 npm start`
2. CasparCG mit dieser `casparcg.config` starten.

Startet der Server später neu, verbindet sich die Seite von selbst wieder. Beim ersten Laden muss er aber laufen.
War er zu spät dran, die Seite über AMCP (`nc 127.0.0.1 5250`) neu laden:

```
PLAY 1-10 [HTML] http://127.0.0.1:3001/
PLAY 2-10 [HTML] http://127.0.0.1:3001/
```

## Prüfen

Bauchbinde einblenden. Key = helle Fläche auf Schwarz, Fill = farbige Grafik.
Vertauscht: `device` und `key-device` des Kanals tauschen.
