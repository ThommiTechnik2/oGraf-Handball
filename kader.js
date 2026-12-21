// Spieltag + Vereine + Kader (Grist) -> Aufstellung für die Grafiken. Reine Funktionen, von server.js und tools/grist-check.js benutzt.
// Für jede Seite (Heim/Gast), auf der in "Spieltag" ein Verein gewählt ist, kommen Name, Kürzel, Farbe, Logo, Trainer und
// Spieler aus Vereine/Kader. Seiten ohne Auswahl bleiben bei Spiel, Design, Staff und Spieler.
const txt = (v) => String(v === null || v === undefined ? "" : v).trim();
const num = (v) => (Number(v) > 0 ? Number(v) : null); // Grist liefert für leere Zahlenfelder 0
const isKeeper = (p) => /^(TW|GK)$/i.test(txt(p.pos));

function applyKader(data, rows) {
  const info = [], hinweise = [];
  const tag = (rows.Spieltag || [])[0];
  if (!tag) return { info, hinweise };
  data.match = { ...data.match, frauen: tag.Frauen === true, ko: tag["K.-o.-Spiel"] === true }; // weibliche Formen; Unentschieden ist nicht das Ende
  const vereine = rows.Vereine || [];
  const sides = [["Heim", "home", "H"], ["Gast", "away", "A"]];
  if (Number(tag.Heim) > 0 && tag.Heim === tag.Gast) hinweise.push("Heim und Gast sind derselbe Verein");

  for (const [side, key, team] of sides) {
    const ref = Number(tag[side]);
    if (!(ref > 0)) continue;
    const v = vereine.find((x) => x._id === ref);
    if (!v) { hinweise.push(`${side}: gewählter Verein nicht gefunden`); continue; }

    data.match = { ...data.match, ["team_" + key]: txt(v.Verein), ["kurz_" + key]: txt(v["Kürzel"]) || txt(v.Verein).slice(0, 3).toUpperCase() };
    // ohne eigenes Logo leer lassen, sonst bliebe das des letzten Gegners aus "Design" stehen
    data.design = { ...data.design, ["logo_" + key]: txt(v.Logo) };
    if (txt(v.Farbe)) data.design[key + "_color"] = txt(v.Farbe);
    data.staff = data.staff.filter((s) => s.team !== team);
    if (txt(v.Trainer)) data.staff.push({ team, role: txt(v["Trainer-Rolle"]) || "Trainer", name: txt(v.Trainer), photo: "", info: "" });

    const kader = (rows.Kader || []).filter((k) => k.Verein === ref && (txt(k.Nachname) || txt(k.Vorname)));
    const list = kader.filter((k) => /^(start|bank)$/i.test(txt(k.Status))).map((k) => ({
      team, nr: num(k.Nummer), last: txt(k.Nachname), first: txt(k.Vorname), pos: txt(k.Position),
      starter: /^start$/i.test(txt(k.Status)), captain: k["Kapitän"] === true, photo: txt(k.Foto),
      year: num(k.Jahrgang) || "", age: "", games: k.Spiele ?? "", goals: k.Tore ?? "", sevenm: txt(k.Siebenmeter),
      suspensions: k.Zeitstrafen ?? "", honours: txt(k.Erfolge),
    })).sort((a, b) => (a.nr ?? 999) - (b.nr ?? 999) || a.last.localeCompare(b.last, "de"));
    data.players = data.players.filter((p) => p.team !== team).concat(list);

    const start = list.filter((p) => p.starter);
    info.push(`${side} ${txt(v.Verein)}: ${start.length} Start, ${list.length - start.length} Bank, ${kader.length - list.length} nicht dabei`);
    if (!list.length) hinweise.push(`${side}: niemand auf Start oder Bank`);
    else {
      if (start.length !== 7) hinweise.push(`${side}: ${start.length} statt 7 auf Start`);
      const tw = start.filter(isKeeper).length;
      if (tw !== 1) hinweise.push(`${side}: ${tw} Torhüter auf Start`);
      if (list.length > 16) hinweise.push(`${side}: ${list.length} im Aufgebot, Companion zeigt 16`);
      const ohne = list.filter((p) => p.nr === null);
      if (ohne.length) hinweise.push(`${side}: ohne Nummer: ${ohne.map((p) => p.last).join(", ")}`);
      const doppelt = [...new Set(list.map((p) => p.nr).filter((n, i, a) => n !== null && a.indexOf(n) !== i))];
      if (doppelt.length) hinweise.push(`${side}: Nummer doppelt: ${doppelt.join(", ")}`);
    }
  }
  return { info, hinweise };
}

module.exports = { applyKader };
