// Einmalige Einrichtung: legt in Grist alle Tabellen aus GRIST.md an
// (Design, Spiel, Spieler, Staff, Bauchbinden, Ergebnisse, Social, Automatik,
// Vereine, Kader, Spieltag, Positionen als Nachschlageliste) und füllt sie mit Beispiel-/Startwerten.
// Es gibt keine Excel-Quelle (Grist ist hier von Anfang an die Datenquelle).
// Bereits vorhandene Tabellen werden NICHT überschrieben oder ergänzt
// (zum Neuimport: Tabelle in Grist löschen und Skript erneut laufen lassen).
//
//   node tools/grist-import.js            Import
//   node tools/grist-import.js --probe    nur anzeigen, was passieren würde
const grist = require("../grist");

const DRY = process.argv.includes("--probe");

// Beispielvereine: Nummer, Nachname, Vorname, Position, Jahrgang, Spiele, Tore, 7-Meter, Zeitstrafen, Status, Kapitän
const BEISPIELKADER = {
  "HC Beispiel": [
    [1, "Beispiel", "Tim", "TW", 1997, 14, 1, "", 0, "Start"], [7, "Muster", "Jan", "LA", 2003, 14, 48, "", 2, "Start"],
    [10, "Testfall", "Leo", "RL", 2000, 13, 61, "4/6", 7, "Start"], [13, "Vorlage", "Max", "RM", 1995, 14, 72, "28/34", 5, "Start", true],
    [18, "Platzhalter", "Ben", "RR", 2002, 12, 39, "", 4, "Start"], [22, "Demo", "Luca", "RA", 2005, 14, 44, "3/3", 1, "Start"],
    [31, "Entwurf", "Nico", "KM", 1998, 14, 35, "", 9, "Start"], [12, "Reserve", "Jonas", "TW", 2004, 9, 0, "", 0, "Bank"],
    [20, "Ersatz", "David", "RL", 2006, 11, 17, "", 3, "Bank"], [25, "Pause", "Simon", "KM", 2001, 6, 8, "", 2, "nicht dabei"],
  ],
  "SV Muster": [
    [1, "Muster", "Nik", "TW", 1993, 14, 0, "", 0, "Start"], [4, "Probe", "Finn", "LA", 2004, 13, 41, "", 1, "Start"],
    [9, "Versuch", "Noah", "RL", 1999, 14, 67, "9/13", 6, "Start"], [14, "Exempel", "Paul", "RM", 1996, 14, 58, "24/29", 4, "Start", true],
    [19, "Modell", "Elias", "RR", 2001, 11, 36, "", 3, "Start"], [23, "Schablone", "Timo", "RA", 2006, 14, 52, "", 2, "Start"],
    [33, "Testmann", "Jonas", "KM", 1997, 13, 31, "", 8, "Start"], [16, "Wechsel", "Oskar", "TW", 2002, 8, 0, "", 0, "Bank"],
    [27, "Bankmann", "Till", "RR", 2005, 10, 14, "", 1, "Bank"], [30, "Ausfall", "Marc", "LA", 2000, 5, 9, "", 0, "nicht dabei"],
  ],
  "TV Vorlage": [
    [1, "Kasten", "Emil", "TW", 1998, 13, 0, "", 0, "Start"], [5, "Linie", "Jakob", "LA", 2003, 14, 37, "", 1, "Start"],
    [8, "Skizze", "Moritz", "RL", 2000, 14, 55, "", 5, "Start"], [11, "Raster", "Felix", "RM", 1994, 14, 63, "19/25", 3, "Start", true],
    [17, "Pixel", "Anton", "RR", 2002, 12, 42, "", 4, "Start"], [21, "Rahmen", "Karl", "RA", 2004, 13, 33, "", 0, "Start"],
    [28, "Muster", "Hugo", "KM", 1999, 14, 40, "", 7, "Start"], [15, "Kopie", "Liam", "RM", 2006, 7, 11, "", 1, "Bank"],
  ],
};

// Auswahlliste (Grist-Typ "Choice"), optional mit Farben
function auswahl(werte) {
  const farben = Object.fromEntries(Object.entries(werte).filter(([, f]) => f).map(([w, f]) => [w, { fillColor: f, textColor: "#ffffff" }]));
  return JSON.stringify({ choices: Object.keys(werte), choiceOptions: farben });
}

const alle = async (t) => (await grist.api(`/tables/${t}/records`)).records;
const tabelleRef = async (id) => (await alle("_grist_Tables")).find((r) => r.fields.tableId === id).id;
const spalteRef = async (table, col) => {
  const t = await tabelleRef(table);
  return (await alle("_grist_Tables_column")).find((r) => r.fields.parentId === t && r.fields.colId === col).id;
};
const verein = async (name) => ((await alle("Vereine")).find((r) => r.fields.Verein === name) || {}).id || 0;

// Verweis-Spalte soll den Namen des Vereins zeigen statt der Zeilennummer
async function zeige(table, col, zielspalte) {
  const ref = await spalteRef(table, col);
  await grist.api("/apply", [
    ["UpdateRecord", "_grist_Tables_column", ref, { visibleCol: await spalteRef("Vereine", zielspalte) }],
    ["SetDisplayFormula", table, null, ref, `$${col}.${zielspalte}`],
  ]);
}

// Seite "Spieltag": oben die Auswahl, darunter die Kader von Heim und Gast
async function spieltagSeite() {
  const view = (await alle("_grist_Views")).find((r) => r.fields.name === "Spieltag");
  if (!view) return console.log("  Seite Spieltag nicht gefunden, Kader-Ansichten bitte von Hand hinzufügen");
  const kader = await tabelleRef("Kader"), seite = await spalteRef("Kader", "Seite");
  for (const s of ["Heim", "Gast"]) {
    const r = await grist.api("/apply", [["CreateViewSection", kader, view.id, "record", null, null]]);
    const sectionRef = r.retValues[0].sectionRef;
    await grist.api("/apply", [
      ["UpdateRecord", "_grist_Views_section", sectionRef, { title: `Kader ${s}` }],
      ["AddRecord", "_grist_Filters", null, { viewSectionRef: sectionRef, colRef: seite, filter: JSON.stringify({ included: [s] }), pinned: false }],
    ]);
  }
}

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
      { Schluessel: "verlaengerung_min", Wert: 5, Hinweis: "Minuten pro Halbzeit der Verlängerung (IHF: 2x5)" },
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
  // Spieltag-Auswahl: Reihenfolge wichtig, Kader und Spieltag verweisen auf Vereine
  {
    id: "Vereine",
    cols: [["Verein", "Verein", "Text"], ["Kuerzel", "Kürzel", "Text"], ["Liga", "Liga", "Text"], ["Farbe", "Farbe", "Text"], ["Logo", "Logo", "Text"], ["Trainer", "Trainer", "Text"], ["TrainerRolle", "Trainer-Rolle", "Choice", { widgetOptions: auswahl({ Trainer: "", Trainerin: "" }) }]],
    seed: [
      { Verein: "HC Beispiel", Kuerzel: "BSP", Liga: "Beispielliga", Farbe: "#1e5fd9", Trainer: "Martin Beispielmann" },
      { Verein: "SV Muster", Kuerzel: "MUS", Liga: "Beispielliga", Farbe: "#d9261e", Trainer: "Peter Vorlagen" },
      { Verein: "TV Vorlage", Kuerzel: "VOR", Liga: "Beispielliga", Farbe: "#1f8a4c", Trainer: "Kurt Entwurfer" },
    ],
  },
  {
    id: "Spieltag",
    cols: [["Heim", "Heim", "Ref:Vereine"], ["Gast", "Gast", "Ref:Vereine"], ["Frauen", "Frauen", "Bool"], ["KO", "K.-o.-Spiel", "Bool"], ["Notiz", "Notiz", "Text"]],
    zeigt: { Heim: "Verein", Gast: "Verein" },
    seed: async (verein) => [{ Heim: await verein("HC Beispiel"), Gast: await verein("SV Muster"), Notiz: "Es zählt nur die erste Zeile" }],
  },
  {
    id: "Kader",
    cols: [
      ["Verein", "Verein", "Ref:Vereine"], ["Status", "Status", "Choice", { widgetOptions: auswahl({ Start: "#2e9e5b", Bank: "#e0a100", "nicht dabei": "#8a8f98" }) }],
      ["Nummer", "Nummer", "Numeric"], ["Nachname", "Nachname", "Text"], ["Vorname", "Vorname", "Text"],
      ["Position", "Position", "Choice", { widgetOptions: auswahl({ TW: "", RL: "", RM: "", RR: "", LA: "", RA: "", KM: "" }) }],
      ["Kapitaen", "Kapitän", "Bool"], ["Jahrgang", "Jahrgang", "Numeric"], ["Spiele", "Spiele", "Numeric"], ["Tore", "Tore", "Numeric"],
      ["Siebenmeter", "Siebenmeter", "Text"], ["Zeitstrafen", "Zeitstrafen", "Numeric"], ["Erfolge", "Erfolge", "Text"], ["Foto", "Foto", "Text"],
      // Filter für die Seite "Spieltag": auf welcher Seite spielt der Verein heute?
      ["Seite", "Seite", "Text", { isFormula: true, formula: 't = Spieltag.lookupOne()\nif not $Verein: return ""\nreturn "Heim" if $Verein == t.Heim else "Gast" if $Verein == t.Gast else ""' }],
    ],
    zeigt: { Verein: "Verein" },
    seed: async (verein) => {
      const out = [];
      for (const [name, liste] of Object.entries(BEISPIELKADER)) {
        const id = await verein(name);
        if (!id) continue; // Vereine gab es schon und enthält die Beispiele nicht
        for (const [Nummer, Nachname, Vorname, Position, Jahrgang, Spiele, Tore, Siebenmeter, Zeitstrafen, Status, Kapitaen = false] of liste)
          out.push({ Verein: id, Status, Nummer, Nachname, Vorname, Position, Kapitaen, Jahrgang, Spiele, Tore, Siebenmeter, Zeitstrafen });
      }
      return out;
    },
    danach: spieltagSeite,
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
    const seedCount = typeof p.seed === "function" ? "" : p.seed ? p.seed.length : 0;
    console.log(`- ${p.id}: neue Tabelle${p.seed ? ` mit ${seedCount ? seedCount + " " : ""}Beispielzeile(n)` : ""}`);
    if (DRY) continue;
    await grist.createTable(p.id, p.cols.map(([id, label, type, extra]) => ({ id, fields: { label, type, ...extra } })));
    for (const [col, ziel] of Object.entries(p.zeigt || {})) await zeige(p.id, col, ziel);
    if (p.seed) await grist.addRecords(p.id, typeof p.seed === "function" ? await p.seed(verein) : p.seed);
    if (p.danach) await p.danach();
  }
  console.log(DRY ? "\nProbelauf fertig, es wurde nichts geändert." : "\nFertig. Server neu laden: http://localhost:3001/api/reload");
})().catch((e) => { console.error("Import fehlgeschlagen:", e.message); process.exit(1); });
