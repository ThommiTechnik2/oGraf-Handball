// Einmalige Einrichtung: legt in Grist alle Tabellen aus GRIST.md an
// (Design, Spiel, Spieler, Staff, Bauchbinden, Ergebnisse, Social, Automatik,
// Positionen als Nachschlageliste) und füllt sie mit Beispiel-/Startwerten.
// Es gibt keine Excel-Quelle (Grist ist hier von Anfang an die Datenquelle).
// Bereits vorhandene Tabellen werden NICHT überschrieben oder ergänzt
// (zum Neuimport: Tabelle in Grist löschen und Skript erneut laufen lassen).
//
//   node tools/grist-import.js            Import
//   node tools/grist-import.js --probe    nur anzeigen, was passieren würde
const grist = require("../grist");

const DRY = process.argv.includes("--probe");

const PLAN = [
  {
    id: "Design",
    cols: [["Schluessel", "Schlüssel", "Text"], ["Wert", "Wert", "Any"], ["Hinweis", "Hinweis", "Text"]],
    seed: [
      { Schluessel: "font_main", Wert: "Barlow Condensed", Hinweis: "Schriftart, im Rechner installieren oder Ersatz (Arial Narrow)" },
      { Schluessel: "fps", Wert: 50, Hinweis: "OBS-Browserquelle: benutzerdefinierte Bildrate 50 (Produktion 50p), Timings in Vielfachen von 20 ms" },
      { Schluessel: "home_color", Wert: "#1e5fd9", Hinweis: "Akzentfarbe Heim" },
      { Schluessel: "away_color", Wert: "#d9261e", Hinweis: "Akzentfarbe Gast" },
      { Schluessel: "sub_phase_ms", Wert: 2000, Hinweis: "Wechsel: Zeit zwischen RAUS und REIN" },
      { Schluessel: "logo_home", Wert: "", Hinweis: "Pfad/URL Logo Heim" },
      { Schluessel: "logo_away", Wert: "", Hinweis: "Pfad/URL Logo Gast" },
    ],
  },
  {
    id: "Spiel",
    cols: [["Schluessel", "Schlüssel", "Text"], ["Wert", "Wert", "Any"], ["Hinweis", "Hinweis", "Text"]],
    seed: [
      { Schluessel: "team_home", Wert: "HC Beispiel", Hinweis: "Name Heim" },
      { Schluessel: "team_away", Wert: "SV Muster", Hinweis: "Name Gast" },
      { Schluessel: "kurz_home", Wert: "BSP", Hinweis: "Kürzel Heim (3 Buchstaben)" },
      { Schluessel: "kurz_away", Wert: "MUS", Hinweis: "Kürzel Gast (3 Buchstaben)" },
      { Schluessel: "halbzeit_min", Wert: 30, Hinweis: "Minuten pro Halbzeit (IHF: 2x30)" },
      { Schluessel: "timeouts_je_team", Wert: 3, Hinweis: "Team-Time-outs pro Team und Spiel, je 1 Minute" },
      { Schluessel: "schiedsrichter", Wert: "", Hinweis: "" },
      { Schluessel: "schiedsrichter1", Wert: "", Hinweis: "Schiedsrichter 1" },
      { Schluessel: "schiedsrichter2", Wert: "", Hinweis: "Schiedsrichter 2" },
      { Schluessel: "kommentator", Wert: "", Hinweis: "" },
      { Schluessel: "experte", Wert: "", Hinweis: "Experte (Co-Kommentar)" },
      { Schluessel: "reporter", Wert: "", Hinweis: "" },
    ],
  },
  {
    id: "Spieler",
    cols: [
      ["Team", "Team", "Text"], ["Nummer", "Nummer", "Numeric"], ["Nachname", "Nachname", "Text"], ["Vorname", "Vorname", "Text"],
      ["Position", "Position", "Text"], ["StartSieben", "Start-Sieben", "Bool"], ["Kapitaen", "Kapitän", "Bool"], ["Foto", "Foto", "Text"],
      ["Alter", "Alter", "Numeric"], ["Spiele", "Spiele", "Numeric"], ["Tore", "Tore", "Numeric"], ["Siebenmeter", "Siebenmeter", "Text"], ["Zeitstrafen", "Zeitstrafen", "Numeric"],
    ],
    seed: [
      { Team: "H", Nummer: 1, Nachname: "Beispiel", Vorname: "Tim", Position: "TW", StartSieben: true, Kapitaen: false, Foto: "", Alter: "", Spiele: "", Tore: 0, Siebenmeter: "", Zeitstrafen: 0 },
      { Team: "A", Nummer: 1, Nachname: "Muster", Vorname: "Nik", Position: "TW", StartSieben: true, Kapitaen: false, Foto: "", Alter: "", Spiele: "", Tore: 0, Siebenmeter: "", Zeitstrafen: 0 },
    ],
  },
  { id: "Staff", cols: [["Team", "Team", "Text"], ["Rolle", "Rolle", "Text"], ["Name", "Name", "Text"], ["Foto", "Foto", "Text"], ["Info", "Info", "Text"]] },
  {
    id: "Bauchbinden",
    cols: [["Kennung", "ID", "Text"], ["Logo", "Logo", "Text"], ...[1, 2, 3, 4].flatMap((i) => [[`Name${i}`, `Name${i}`, "Text"], [`Funktion${i}`, `Funktion${i}`, "Text"]])],
  },
  { id: "Ergebnisse", cols: [["Kennung", "ID", "Text"], ["Titel", "Titel", "Text"], ["Logo", "Logo", "Text"], ["Heim", "Heim", "Text"], ["Tore_H", "Tore_H", "Any"], ["Tore_A", "Tore_A", "Any"], ["Gast", "Gast", "Text"]] },
  { id: "Social", cols: [["Kennung", "ID", "Text"], ["Zeile1", "Zeile1", "Text"], ["Icon1", "Icon1", "Text"], ["Zeile2", "Zeile2", "Text"], ["Icon2", "Icon2", "Text"]] },
  {
    id: "Automatik",
    cols: [["Minute", "Minute", "Numeric"], ["Aktion", "Aktion", "Text"], ["Aus_nach_s", "Aus_nach_s", "Numeric"], ["Aus_Aktion", "Aus_Aktion", "Text"], ["Aktiv", "Aktiv", "Bool"], ["Hinweis", "Hinweis", "Text"]],
    seed: [
      { Minute: 20, Aktion: "results/spieltag/on", Aus_nach_s: 10, Aus_Aktion: "", Aktiv: false, Hinweis: "Beispiel: Spielübersicht bei Minute 20 für 10 s. Aktiv anhaken, ID aus Tabelle Ergebnisse" },
      { Minute: 30, Aktion: "social/web/on", Aus_nach_s: 8, Aus_Aktion: "", Aktiv: false, Hinweis: "Beispiel: Social-Balken bei Minute 30 für 8 s" },
    ],
  },
  {
    id: "Statistikkarten",
    cols: [
      ["Kennung", "ID", "Text"], ["Team", "Team", "Text"], ["Nummer", "Nummer", "Numeric"], ["Titel", "Titel", "Text"],
      ["Zeile1", "Zeile1", "Text"], ["Zeile2", "Zeile2", "Text"], ["Form", "Form", "Text"], ["Gesamt", "Gesamt", "Text"], ["Quote", "Quote", "Text"],
    ],
  },
  {
    id: "Positionen",
    cols: [["Kuerzel", "Kürzel", "Text"], ["Position", "Position", "Text"], ["Erklaerung", "Erklärung", "Text"]],
    seed: [
      { Kuerzel: "TW", Position: "Torwart", Erklaerung: "GK" },
      { Kuerzel: "RL", Position: "Rückraum links", Erklaerung: "LB" },
      { Kuerzel: "RM", Position: "Rückraum Mitte", Erklaerung: "CB" },
      { Kuerzel: "RR", Position: "Rückraum rechts", Erklaerung: "RB" },
      { Kuerzel: "LA", Position: "Außen links", Erklaerung: "LW" },
      { Kuerzel: "RA", Position: "Außen rechts", Erklaerung: "RW" },
      { Kuerzel: "KM", Position: "Kreisläufer", Erklaerung: "PV" },
    ],
  },
];

(async () => {
  if (!grist.enabled) { console.error("Grist ist nicht eingerichtet (Dokument-ID/API-Schlüssel fehlen) – siehe GRIST.md"); process.exit(1); }
  const have = (await grist.tableIds()).map((t) => t.toLowerCase());
  console.log(`Grist: ${grist.config.URL}  Dokument ${grist.config.DOC}${DRY ? "   (nur Probelauf)" : ""}\n`);

  for (const p of PLAN) {
    if (have.includes(p.id.toLowerCase())) { console.log(`- ${p.id}: gibt es in Grist schon, nicht angefasst`); continue; }
    const seedCount = p.seed ? p.seed.length : 0;
    console.log(`- ${p.id}: neue Tabelle${seedCount ? ` mit ${seedCount} Beispielzeile(n)` : ""}`);
    if (DRY) continue;
    await grist.createTable(p.id, p.cols.map(([id, label, type]) => ({ id, fields: { label, type } })));
    if (p.seed) await grist.addRecords(p.id, p.seed);
  }
  console.log(DRY ? "\nProbelauf fertig, es wurde nichts geändert." : "\nFertig. Server neu laden: http://localhost:3000/api/reload");
})().catch((e) => { console.error("Import fehlgeschlagen:", e.message); process.exit(1); });
