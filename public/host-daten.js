// Übersetzt den Serverzustand in die Daten der einzelnen oGraf-Grafiken (Felder siehe ograf/look-1/*.ograf.json).
// Ergebnis: Liste [Instanz, Komponente, Daten] von unten nach oben. Daten = null: Grafik ist aus.
//   media(v): Dateiname aus Grist -> Adresse · lokal(t): Serverzeit -> Zeit auf diesem Rechner

const pad2 = (n) => String(n).padStart(2, "0");
const fmtClock = (ms) => { const s = Math.floor(ms / 1000); return `${pad2(Math.floor(s / 60))}:${pad2(s % 60)}`; };
const txt = (v) => String(v ?? "");
const nummer = (v) => (v === null || v === undefined || v === "" ? "–" : String(v));
const prozent = (n, von) => (von ? Math.round((n / von) * 100) : 0);
const gefuellt = (v) => txt(v).trim() !== "";

const HALBZEITEN = ["1. Halbzeit", "2. Halbzeit", "1. Halbzeit Verlängerung", "2. Halbzeit Verlängerung"];
const POSITIONEN = { TW: "Tor", GK: "Tor", RL: "Rückraum links", LB: "Rückraum links", RM: "Rückraum Mitte", CB: "Rückraum Mitte", RR: "Rückraum rechts", RB: "Rückraum rechts", LA: "Linksaußen", LW: "Linksaußen", RA: "Rechtsaußen", RW: "Rechtsaußen", KM: "Kreis", PV: "Kreis" };

export function grafiken(state, { media, lokal }) {
  const { data, show, clock, score, events } = state;
  const m = data.match || {}, d = data.design || {};
  const frauen = !!m.frauen;

  // ------------------------------------------------------------ Bausteine
  const team = (t) => {
    const k = t === "H" ? "home" : "away";
    return { name: txt(m["team_" + k] || (t === "H" ? "Heim" : "Gast")), code: txt(m["kurz_" + k] || t), color: txt(d[k + "_color"] || "#555555").toLowerCase(), logo: media(d["logo_" + k]) };
  };
  const ohneName = ({ name, ...rest }) => rest;
  // Kopf der Vollbild-Karten. Nach der Pause zeigt "Ende 1. Halbzeit" weiter den Halbzeitstand.
  const kopf = (tag) => {
    const stand = (tag === "Ende 1. Halbzeit" && state.halfScore) || score, so = state.shootout;
    return {
      home: { ...team("H"), score: stand.H }, away: { ...team("A"), score: stand.A },
      tag: tag + (tag === "Spielende" && so.winner ? ` · 7-Meter ${so.H}:${so.A}` : ""),
    };
  };

  // ------------------------------------------------------------ Scorebug
  function scorebug() {
    const pause = !!show.fulltime && show.fulltime.kind === "half", ende = !!show.fulltime && show.fulltime.kind === "final";
    const s7 = show.sevenm, tto = show.timeout, r = state.timeoutStatRows;
    const seite = (t) => { const { name, ...w } = team(t); return { ...w, code: txt(m[t === "H" ? "kurz_home" : "kurz_away"] || (t === "H" ? "HEIM" : "GAST")), crest: w.code, score: score[t] }; };
    const person = (p) => ({ visible: true, nr: nummer(p.nr), first: txt(p.first), name: txt(p.name) });
    // 7-Meter: verwandelt steht mit in der Tor-Zeile; eigene Zeile nur bei verfehlt oder ohne gewählten Schützen
    const s7Zeile = !!s7 && !show.goal && !show.card;
    return {
      home: seite("H"), away: seite("A"),
      clock: { ms: Math.round(clock.ms), running: !!clock.running, at: clock.running ? Math.round(lokal(clock.serverTime)) : 0, endMs: clock.endMs },
      clockText: pause ? "HALBZEIT" : ende ? "SPIELENDE" : "",
      headers: [HALBZEITEN[clock.half - 1], m.runde, m.spielort, state.hashtag].filter(gefuellt).map(String),
      venue: show.scorebugIntro || pause || ende ? txt(m.spielort) : "",
      goal: show.goal ? { ...person(show.goal), count: Number(show.goal.count) || 0, sevenm: !!s7 && s7.result === "tor" } : { visible: false },
      card: show.card ? { ...person(show.card), color: show.card.color === "red" ? "red" : "yellow" } : { visible: false },
      sevenm: !s7Zeile ? { visible: false } : { ...(s7.name ? person(s7) : { visible: true, nr: "", first: "", name: seite(s7.team).code }), made: s7.result === "tor" },
      strip: streifen(),
      timeout: !tto ? { visible: false } : {
        visible: true, team: tto.team, startedAt: Math.round(lokal(tto.startedAt)),
        rows: !show.timeoutStats ? [] : [["Wurfquote", r.shooting], ["Ballverluste", r.turnovers], ["Zeitstrafen", r.suspensions], ["Angriffsdauer (Sek.)", r.duration]]
          .map(([label, w]) => ({ home: txt(w.H), label, away: txt(w.A) })),
      },
      suspensions: (state.suspensions || []).map((s) => ({ team: s.team, nr: nummer(s.nr), name: txt(s.name), remainingMs: Math.round(s.remainingMs) })),
      emptyGoal: { home: !!(show.emptygoal || {}).H, away: !!(show.emptygoal || {}).A },
      passive: show.passiv ? { visible: true, team: show.passiv, passes: state.passes[show.passiv] } : { visible: false },
      breakEndsAt: pause ? Math.round(lokal(show.fulltime.startedAt + Number(m.halbzeitpause_min || 10) * 60000)) : 0,
    };
  }

  // Streifen unter dem Spielstand: Konter, Paraden, Zeit seit letztem Tor oder Tore im Zeitfenster
  function streifen() {
    const zeile = (home, label, away) => ({ visible: true, home: txt(home), label, away: txt(away) });
    if (show.konter) { const { H, A } = state.fastbreaks; return zeile(`${H.made}/${H.att}`, "Konter", `${A.made}/${A.att}`); }
    if (show.paraden) { const w = (s) => `${s.made}/${s.shots} ${prozent(s.made, s.shots)}%`; return zeile(w(state.saves.H), "Paraden", w(state.saves.A)); }
    if (show.lastgoal) {
      const seit = (ms) => (ms == null ? "–:–" : fmtClock(Math.max(0, clock.ms - ms)));
      return zeile(seit(state.lastGoalAtMs.H), "Zeit seit letztem Tor", seit(state.lastGoalAtMs.A));
    }
    if (show.goalswindow) {
      const min = Number(m.fenster_min || 10), ab = clock.ms - min * 60000;
      const zahl = (t) => events.filter((e) => e.type === "goal" && e.team === t && (parseInt(e.minute, 10) - 1) * 60000 >= ab).length;
      return zeile(zahl("H"), `Tore – letzte ${min} Minuten`, zahl("A"));
    }
    return { visible: false };
  }

  // ------------------------------------------------------------ Vollbild-Karten
  function statistik(ende) {
    const r = state.timeoutStatRows, f = state.fastbreaks, s = state.saves, a = state.attackChart;
    const hand = (label, w, einheit = "") => ({ home: w.H ? w.H + einheit : "", label, away: w.A ? w.A + einheit : "" });
    const quote = (label, w, von) => ({ home: `${w.H.made}/${w.H[von]} | ${prozent(w.H.made, w.H[von])}%`, label, away: `${w.A.made}/${w.A[von]} | ${prozent(w.A.made, w.A[von])}%` });
    const konter = quote("Konter", f, "att"), paraden = quote(frauen ? "Paraden" : "Torhüterparaden", s, "shots");
    return {
      ...kopf(ende ? "Spielende" : "Ende 1. Halbzeit"), title: "Statistik",
      rows: ende
        ? [hand("Wurfquote", r.shooting), hand("7-Meter", { H: a.H.sevenm, A: a.A.sevenm }), konter, hand("9m-Würfe", r.nineM), hand("Sonstige klare Würfe", r.otherclear), paraden,
          hand("Ballverluste", r.turnovers), hand("Zeitstrafen", r.suspensions), hand("Angriffseffizienz", r.attackeff), hand("Angriffsdauer", r.duration, "s")]
        : [hand("Wurfquote", r.shooting), konter, paraden, hand("Ballverluste", r.turnovers), hand("Zeitstrafen", r.suspensions), hand("Angriffsdauer", r.duration, "s")],
    };
  }

  function torschuetzen() {
    const phase = show.topscorers, halbzeitMin = Number(m.halbzeit_min || 30); // phase: half, final oder live
    const top = (t) => {
      const zahl = new Map();
      for (const e of events) {
        if (e.type !== "goal" || e.team !== t || e.nr == null || (phase === "half" && parseInt(e.minute, 10) > halbzeitMin)) continue;
        const z = zahl.get(e.nr) || { nr: e.nr, name: e.name, goals: 0 };
        z.goals += 1;
        zahl.set(e.nr, z);
      }
      return [...zahl.values()].sort((a, b) => b.goals - a.goals).slice(0, 5).map((z) => {
        const p = data.players.find((x) => x.team === t && x.nr === z.nr);
        return { nr: String(z.nr), first: txt(p && p.first), name: txt(z.name), goals: z.goals };
      });
    };
    return {
      ...kopf(phase === "half" ? "Ende 1. Halbzeit" : phase === "final" ? "Spielende" : clock.half > 2 ? "Verlängerung" : "2. Halbzeit"),
      title: frauen ? "Top-Torschützinnen" : "Top-Torschützen", scorersHome: top("H"), scorersAway: top("A"),
    };
  }

  function torverteilung({ half }) {
    const verlaengerung = clock.half > 2 && !(show.fulltime && show.fulltime.kind === "final");
    const min = Number(m.halbzeit_min || 30), ab = half === 2 ? min : 0;
    const jeMinute = (t) => {
      const arr = new Array(min + 1).fill(0);
      for (const e of events) {
        const i = Math.max(0, parseInt(e.minute, 10) - 1 || 0) - ab;
        if (e.type === "goal" && e.team === t && i >= 0 && i <= min) arr[i] += 1;
      }
      return arr;
    };
    return {
      ...kopf(half === 2 ? (verlaengerung ? "Verlängerung" : "Spielende") : "Ende 1. Halbzeit"),
      title: half === 2 ? "2. Halbzeit" : "1. Halbzeit", minutes: min, goalsHome: jeMinute("H"), goalsAway: jeMinute("A"),
    };
  }

  function angriff({ team: t }) {
    const a = state.attackChart[t], f = state.fastbreaks[t];
    return {
      team: team(t), title: "Angriffsauswertung", fastbreak: `${f.made}/${f.att} | ${prozent(f.made, f.att)}%`,
      sevenm: txt(a.sevenm), breakthrough: txt(a.breakthrough), longdistance: txt(a.longdistance), zones: a.zones.map(txt),
    };
  }

  const ergebnisse = (x) => ({
    title: txt(x.title || x.id), logo: media(x.logo),
    rows: x.rows.map((r) => ({ home: txt(r.home), homeScore: txt(r.h), awayScore: txt(r.a), away: txt(r.away) })),
  });

  // ------------------------------------------------------------ Karten und Bauchbinden
  function aufstellung(t) {
    const spieler = data.players.filter((p) => p.team === t).sort((a, b) => (a.nr ?? 999) - (b.nr ?? 999));
    const stab = data.staff.filter((s) => s.team === t), trainer = stab.find((s) => /trainer|coach/i.test(s.role)) || stab[0];
    return {
      team: team(t), title: "Aufstellung", players: spieler.map((p) => ({ nr: nummer(p.nr), first: txt(p.first), last: txt(p.last) })),
      coachRole: txt((trainer && trainer.role) || "Trainer"), coach: txt(trainer && trainer.name),
    };
  }

  function schiedsrichter() {
    const names = [m.schiedsrichter1, m.schiedsrichter2].filter(Boolean).map(String);
    if (!names.length && m.schiedsrichter) names.push(String(m.schiedsrichter));
    return { names, function: "Schiedsrichter", country: txt(m.schiedsrichter_land) };
  }

  const bauchbinde = (x) => ({
    columns: x.cols.map((c) => ({ name: txt(c.name), function: txt(c.sub) })),
    team: x.team ? ohneName(team(x.team)) : {}, // leer = ohne Pille
    stat: txt(x.stat),
  });

  function statkarte(x) {
    const p = data.players.find((y) => y.team === x.team && y.nr === x.nr), ok = "✓W1J", daneben = "✗X0LN";
    return {
      team: team(x.team), nr: nummer(x.nr), name: p ? `${p.first} ${p.last}` : "", title: txt(x.title), line1: txt(x.line1), line2: txt(x.line2),
      form: [...txt(x.form)].filter((c) => ok.includes(c) || daneben.includes(c)).map((c) => ok.includes(c)), total: txt(x.total), pct: txt(x.pct),
    };
  }

  function siebenmeter() {
    const so = state.shootout, runden = Math.max(so.thrown.H, so.thrown.A), ab = Math.max(0, runden - 5);
    const seite = (t) => {
      const w = so.throws.filter((x) => x.team === t), letzter = w[w.length - 1];
      return {
        ...ohneName(team(t)), goals: so[t], throws: w.slice(ab, ab + 5).map((x) => !!x.made), lost: !!so.winner && so.winner !== t,
        lastThrow: letzter && letzter.name ? `${letzter.nr ?? ""} ${letzter.name}`.trim() : "",
      };
    };
    return { note: so.winner ? "Entschieden" : runden > 5 ? `Runde ${runden}` : "", home: seite("H"), away: seite("A") };
  }

  function wechsel(x) {
    const phase = Number(d.sub_phase_ms), person = (p) => ({ nr: nummer(p.nr), name: txt(p.name) });
    return { team: team(x.team), pairs: x.pairs.map((p) => ({ out: person(p.out), in: person(p.in) })), run: Number(x.run) || 0, phaseMs: phase >= 0 ? phase : 2000, raised: !!show.social };
  }

  function vorstellung(p) {
    const gespielt = Number(p.games) > 0; // Grist liefert für leere Zahlenfelder 0, die nicht als Wert zeigen
    return {
      nr: txt(p.nr), first: txt(p.first), last: txt(p.last),
      position: (POSITIONEN[txt(p.pos).trim().toUpperCase()] || txt(p.pos)) + (p.captain ? (frauen ? " · Kapitänin" : " · Kapitän") : ""),
      team: { ...team(p.team), name: txt(p.teamName) }, photo: media(p.photo), honours: txt(p.honours).trim(),
      stats: [["Jahrgang", p.year], ["Alter", Number(p.age) > 0 ? p.age : ""], ["Spiele", gespielt ? p.games : ""], ["Tore", gespielt ? p.goals : ""], ["7-Meter", /[1-9]/.test(p.sevenm ?? "") ? p.sevenm : ""]]
        .filter(([, v]) => gefuellt(v)).map(([label, v]) => ({ label, value: String(v) })),
    };
  }

  const social = (x) => ({
    lines: [[x.t1, x.i1], [x.t2, x.i2]].filter(([t]) => gefuellt(t))
      .map(([t, i]) => ({ text: txt(t), icon: /[./]/.test(txt(i)) ? media(txt(i).trim()) : txt(i) })), // Bilddatei oder Name eines eingebauten Icons
  });

  const wenn = (x, fn) => (x ? fn(x) : null);
  const seite = show.lineupH ? "H" : show.lineupA ? "A" : null;
  return [
    ["scorebug", "scorebug", wenn(show.scorebug, scorebug)],
    ["aufstellung", "aufstellung", wenn(seite, aufstellung)],
    ["schiedsrichter", "schiedsrichter", wenn(show.referees, schiedsrichter)],
    ["bauchbinde", "bauchbinde", wenn(show.lowerthird, bauchbinde)],
    ["statkarte", "statkarte", wenn(show.statkarte, statkarte)],
    ["statistik-halbzeit", "statistik", wenn(show.halftimeStats, () => statistik(false))],
    ["statistik-ende", "statistik", wenn(show.finalStats, () => statistik(true))],
    ["torschuetzen", "torschuetzen", wenn(show.topscorers, torschuetzen)],
    ["torverteilung", "torverteilung", wenn(show.goaltimeline, torverteilung)],
    ["angriff", "angriff", wenn(show.attackchart, angriff)],
    ["ergebnisse", "ergebnisse", wenn(show.results, ergebnisse)],
    ["siebenmeter", "siebenmeter", wenn(show.shootout, siebenmeter)],
    ["wechsel", "wechsel", wenn(show.sub, wechsel)],
    ["vorstellung", "vorstellung", wenn(show.player, vorstellung)],
    ["social", "social", wenn(show.social, social)],
  ];
}
