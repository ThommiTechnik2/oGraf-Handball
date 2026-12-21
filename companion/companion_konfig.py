#!/usr/bin/env python3
"""
Erzeugt die Bitfocus-Companion-Konfiguration (Stream Deck XL, 8x4) für die Handball-Grafiken.

    python3 companion_konfig.py [--url http://127.0.0.1:3001] [--aus Handball_generiert.companionconfig]

Format: Export-Version 12 (Companion 5.1.3). Ein Trigger holt /api/state als JSON in die Variable hb_state,
Beschriftungen und Farben der Tasten werden per Ausdruck daraus gelesen. Aufbau der Seiten: siehe LIESMICH.md.
"""
import argparse
import json
import secrets

VERBINDUNG = "handballGrafikenHttp1"
WEISS = 0xFFFFFF
F = {
    "heim": 0x1E4FA8, "gast": 0x6A2FA0, "befehl": 0x2B3037, "anzeige": 0x101215, "gruen": 0x1F6B3A,
    "weg": 0x4A4A4A, "nav": 0x3A3F47, "navaktiv": 0x8A5A12, "gelb": 0xB89600, "alarm": 0x6B2430,
    "onair": 0xD0213C, "verdeckt": 0xD96B00, "gewaehlt": 0x1FA0C8, "leer": 0x000000,
}
SPIEL, HEIM, GAST, BINDEN, GRAFIK, ABLAUF, STATISTIK, SPIELERGRAFIK, WERFEN = range(1, 10)
NICHTS = "/api/select/label"  # harmloser Aufruf für Tasten ohne Inhalt


def nid():
    return secrets.token_urlsafe(16)[:21]


def wert(v, ausdruck=False):
    return {"isExpression": ausdruck, "value": v}


def j(pfad):
    """Ausdruck: Wert aus dem Serverzustand, z. B. j("score.H")"""
    return f"jsonpath($(custom:hb_state), '$.{pfad}')"


# ---------------------------------------------------------------- Aktionen
def get(pfad, ausdruck=False, variable="", als_text=True):
    return {"id": nid(), "definitionId": "get", "connectionId": VERBINDUNG, "type": "action", "upgradeIndex": 3,
            "options": {"url": wert(pfad, ausdruck), "header": wert(""), "jsonResultDataVariable": wert(variable),
                        "result_stringify": wert(als_text), "statusCodeVariable": wert("")}}


def seite(nr):
    return {"id": nid(), "definitionId": "set_page", "connectionId": "internal", "type": "action", "children": {},
            "options": {"surfaceId": wert("self"), "page": wert(nr)}}


def warte(ms):
    return {"id": nid(), "definitionId": "wait", "connectionId": "internal", "type": "action", "children": {},
            "options": {"time": wert(str(ms), True)}}


# ---------------------------------------------------------------- Tasten
def farbe_wenn(ausdruck, farbe):
    return {"id": nid(), "definitionId": "check_expression", "connectionId": "internal", "type": "feedback",
            "isInverted": wert(False), "options": {"expression": wert(ausdruck, True)}, "children": {},
            "styleOverrides": [{"overrideId": nid(), "elementId": "box0", "elementProperty": "color",
                                "override": wert(F[farbe])}]}


def ebene(id_, name, typ, **felder):
    basis = {"enabled": True, "opacity": 100, "x": 0, "y": 0, "width": 100, "height": 100, "rotation": 0}
    return {"id": id_, "name": name, "usage": "auto", "type": typ, **{k: wert(v) for k, v in basis.items()}, **felder}


def taste(text, aktionen=(), farbe="befehl", rueckmeldung=(), ausdruck=False, halten=0, groesse=28):
    """halten: Millisekunden, die man die Taste drücken muss (0 = sofort)"""
    sets = {"down": [], "up": [], str(halten): list(aktionen)} if halten else {"down": list(aktionen), "up": []}
    return {
        "type": "button-layered",
        "style": {"layers": [
            {"id": "canvas", "name": "Canvas", "usage": "auto", "type": "canvas",
             "decoration": wert("border"), "showStatusIcons": wert("default")},
            ebene("box0", "Background", "box", pinnedProperties=["color"], color=wert(F[farbe]), cornerRadius=wert(0),
                  borderWidth=wert(0), borderColor=wert(0), borderPosition=wert("inside")),
            ebene("text0", "Text", "text",
                  pinnedProperties=["text", "fontsize", "fontsizeAllowShrink", "color", "halign", "valign"],
                  text=wert(text, ausdruck), color=wert(WEISS), halign=wert("center"), valign=wert("center"),
                  fontsize=wert(groesse), fontsizeAllowShrink=wert(True), font=wert("companion-sans"),
                  weight=wert("normal"), styles=wert([]), outlineColor=wert(4278190080)),
        ]},
        "options": {"stepProgression": "auto", "stepExpression": "", "rotaryActions": False,
                    "canModifyStyleInApis": True, "notes": ""},
        "feedbacks": list(rueckmeldung),
        "steps": {"0": {"action_sets": sets, "options": {"runWhileHeld": [halten] if halten else []}}},
        "localVariables": [],
    }


def api(text, pfad, farbe="befehl", an=None, **kw):
    """Taste mit einem API-Aufruf; an = Ausdruck, bei dem die Taste rot (auf Sendung) wird"""
    return taste(text, [get("/api/" + pfad)], farbe, [farbe_wenn(an, "onair")] if an else [], **kw)


def verbinde(*teile):
    """Ausdruck: Texte verbinden (in Companion rechnet + nur mit Zahlen)"""
    return f"concat({', '.join(teile)})"


def zeigt(pfad):
    return f"bool({j('show.' + pfad)})"


def rot_orange(an, sichtbar):
    return [farbe_wenn(f"{an} && {sichtbar}", "onair"), farbe_wenn(f"{an} && !({sichtbar})", "verdeckt")]


def streifen(text, pfad, feld):
    """Streifen unter dem Spielstand: rot = im Bild, orange = an, aber unsichtbar, weil der Scorebug aus ist"""
    return taste(text, [get("/api/" + pfad)], "befehl", rot_orange(zeigt(feld), zeigt("scorebug")))


def kurz(t):
    return f"({j('data.match.kurz_home')} || 'HEIM')" if t == "H" else f"({j('data.match.kurz_away')} || 'GAST')"


def t_ausdruck(text):
    """Template-Ausdruck: Text mit ${...}"""
    return "`" + text + "`"


def team_taste(t, text, pfad, an=None, **kw):
    """Taste in Teamfarbe, {K} im Text wird zum Teamkürzel"""
    return api(t_ausdruck(text.replace("{K}", "${" + kurz(t) + "}")), pfad, "heim" if t == "H" else "gast", an,
               ausdruck=True, **kw)


def nav(aktiv):
    ziele = [("SPIEL", SPIEL, "nav", []), ("HEIM", HEIM, "heim", [get("/api/select/team/H")]),
             ("GAST", GAST, "gast", [get("/api/select/team/A")]), ("BINDEN", BINDEN, "nav", []),
             ("GRAFIK", GRAFIK, "nav", []), ("ABLAUF", ABLAUF, "nav", []), ("STATISTIK", STATISTIK, "nav", [])]
    reihe = []
    for text, nr, farbe, extra in ziele:
        if nr == aktiv and nr in (HEIM, GAST):
            # auf den Spielerseiten führt die eigene Taste weiter, der gewählte Spieler bleibt gewählt
            reihe.append(taste("SPIELER-\\nGRAFIK ▶", [seite(SPIELERGRAFIK)], "navaktiv"))
        elif nr == aktiv:
            reihe.append(taste(f"● {text}", [], "navaktiv"))
        elif nr in (HEIM, GAST):
            k = kurz("H" if nr == HEIM else "A")
            reihe.append(taste(t_ausdruck("${" + k + "}\\nSPIELER"), extra + [seite(nr)], farbe, ausdruck=True))
        else:
            reihe.append(taste(text, [seite(nr)], farbe))
    reihe.append(taste("ALLES AUS\\n(halten)", [get("/api/hide-all")], "alarm", halten=600))
    return reihe


def baue_seite(nr, name, reihen):
    controls = {}
    for r, reihe in enumerate(reihen + [nav(nr)]):
        assert len(reihe) <= 8, (name, r)
        for s, t in enumerate(reihe):
            if t is not None:
                controls.setdefault(str(r), {})[str(s)] = t
    return {"id": nid(), "name": name, "controls": controls, "pageVariables": [],
            "gridSize": {"minColumn": 0, "maxColumn": 7, "minRow": 0, "maxRow": 3}}


# ---------------------------------------------------------------- Seiten
MS = f"({j('clock.ms')} || 0)"
# Minuten selbst rechnen: msToTimestamp beginnt nach 60 Minuten wieder bei 00 (Verlängerung)
UHR = "${" + f"concat({MS} < 600000 ? '0' : '', floor({MS} / 60000), ':', msToTimestamp({MS}, 'ss'))" + "}"
GEWAEHLT = "${" + j("select.label") + " || '–'}"


def seite_spiel():
    def stand(t):
        return taste(t_ausdruck("${" + kurz(t) + "}\\n${" + j(f"score.{t}") + "}"), [], "heim" if t == "H" else "gast",
                     ausdruck=True, groesse=38)

    def timeout(t):
        return team_taste(t, "TIMEOUT\\n{K} (${" + j(f"timeouts.{t}") + "})", f"timeout/{t}",
                          f"{j('show.timeout.team')} == '{t}'")

    return baue_seite(SPIEL, "HB Spiel", [
        [stand("H"), team_taste("H", "{K}\\nKORREKTUR\\n+1", "score/H/1"), team_taste("H", "{K} TOR\\nZURÜCK", "goal/H/undo"),
         taste(t_ausdruck(UHR + "\\n${" + f"{j('clock.half')} > 2 ? {verbinde(repr('VL '), j('clock.half') + ' - 2')} : {verbinde(j('clock.half'), repr('. HZ'))}" + "}"), [], "anzeige",
               [farbe_wenn(f"bool({j('clock.running')})", "gruen")], ausdruck=True, groesse=34),
         taste(t_ausdruck("GEWÄHLT\\n" + GEWAEHLT), [], "anzeige", ausdruck=True),
         team_taste("A", "{K} TOR\\nZURÜCK", "goal/A/undo"), team_taste("A", "{K}\\nKORREKTUR\\n+1", "score/A/1"), stand("A")],
        [api("UHR\\nSTART", "clock/start", "gruen"), api("UHR\\nPAUSE", "clock/pause", "alarm"),
         api("UHR\\n−1 s", "clock/adjust/-1"), api("UHR\\n+1 s", "clock/adjust/1"),
         api("UHR\\n−1 min", "clock/adjust/-60"), api("UHR\\n+1 min", "clock/adjust/60"),
         api("1. HZ\\nSETZEN\\n(halten)", "clock/half/1", "weg", halten=1000),
         api("2. HZ\\nSETZEN\\n(halten)", "clock/half/2", "weg", halten=1000)],
        [api("SCORE-\\nBUG", "show/scorebug/toggle", an=zeigt("scorebug")), api("SLOMO", "slomo", an=zeigt("slomo")),
         timeout("H"), timeout("A"),
         api("TIMEOUT\\nSTATISTIK", "show/timeout-stats/toggle", an=zeigt("timeoutStats")),
         streifen("LETZTES\\nTOR", "show/last-goal/toggle", "lastgoal"),
         team_taste("H", "{K}\\nLEERES\\nTOR", "emptygoal/H", zeigt("emptygoal.H")),
         team_taste("A", "{K}\\nLEERES\\nTOR", "emptygoal/A", zeigt("emptygoal.A"))],
    ])


def seite_spieler(t):
    farbe = "heim" if t == "H" else "gast"
    # Liste aller Spieler dieses Teams, i = Position in der Grist-Reihenfolge
    def feld(name, i):
        return f"jsonpath($(custom:hb_state), '$.data.players[?(@.team==\"{t}\")].{name}')[{i}]"

    def spieler(i):
        text = t_ausdruck("${" + feld("last", i) + " ? " + verbinde(feld("nr", i) + " ?? '–'", "'\\n'", feld("last", i)) + " : ''}")
        url = t_ausdruck("${" + f"({feld('nr', i)} ?? '') !== ''" + " ? " + verbinde(f"'/api/select/nr/{t}/'", feld("nr", i))
                         + f" : '{NICHTS}'" + "}")
        gewaehlt = f"{j('select.team')} == '{t}' && {j('select.index')} == {i} && bool({feld('last', i)})"
        return taste(text, [get(url, True)], "leer",
                     [farbe_wenn(f"bool({feld('last', i)})", farbe), farbe_wenn(gewaehlt, "gewaehlt")], ausdruck=True)

    def aktion(text, pfad, f="befehl", an=None):
        return api(t_ausdruck(text + "\\n" + GEWAEHLT), pfad, f, an, ausdruck=True)

    return baue_seite(HEIM if t == "H" else GAST, "HB Heim" if t == "H" else "HB Gast", [
        [spieler(i) for i in range(8)],
        [spieler(i) for i in range(8, 16)],
        [aktion("TOR", f"goal/{t}", "gruen"), aktion("7M TOR", f"goal/{t}/7m", "gruen"),
         aktion("2 MIN", "suspension/start", "alarm"), aktion("GELB", "card/yellow", "gelb"),
         aktion("ROT", "card/red", "onair"), aktion("BINDE", "lowerthird/spieler", an=f"{j('show.lowerthird.key')} == "
                + verbinde("'spieler'", j("select.team"), j("select.player.nr"))),
         aktion("STAT-BINDE", "lowerthird/statistik", an=f"{j('show.lowerthird.key')} == "
                + verbinde("'statistik'", j("select.team"), j("select.player.nr"))),
         team_taste(t, "{K} TOR\\nZURÜCK", f"goal/{t}/undo")],
    ])


def gewaehltes_team():
    """Spieler-Tasten für das gerade gewählte Team, i = Position in der Aufstellung"""
    team, raus = j("select.team"), j("pendingOut")

    def feld(name, i):
        pfad = verbinde("'$.data.players[?(@.team==\"'", team, f"'\")].{name}'")
        return f"jsonpath($(custom:hb_state), {pfad})[{i}]"

    def spieler(i):
        nr, last = feld("nr", i), feld("last", i)
        text = t_ausdruck("${" + last + " ? " + verbinde(nr + " ?? '–'", "'\\n'", last) + " : ''}")
        url = t_ausdruck("${" + f"({nr} ?? '') !== '' ? {verbinde(repr('/api/select/nr/'), team, repr('/'), nr)} : '{NICHTS}'" + "}")
        return taste(text, [get(url, True)], "leer", [
            farbe_wenn(f"bool({last}) && {team} == 'H'", "heim"), farbe_wenn(f"bool({last}) && {team} == 'A'", "gast"),
            farbe_wenn(f"bool({last}) && {raus} == {verbinde(nr, repr(' '), last)}", "alarm"),
            farbe_wenn(f"bool({last}) && {j('select.index')} == {i}", "gewaehlt")], ausdruck=True)

    return spieler


def seite_spielergrafik():
    """Eine Seite für beide Teams: zeigt die Spieler des gerade gewählten Teams"""
    team, label, raus = j("select.team"), j("select.label"), j("pendingOut")
    spieler = gewaehltes_team()

    def wahl(text, bedingung, ja, nein, farbe, rueckmeldung):
        """Taste mit zwei möglichen Aufrufen, je nach Zustand"""
        url = t_ausdruck("${" + f"{bedingung} ? '{ja}' : '{nein}'" + "}")
        return taste(t_ausdruck(text), [get(url, True)], farbe, rueckmeldung, ausdruck=True)

    vorgestellt = (f"{zeigt('player')} && {j('show.player.team')} == {team}"
                   f" && {j('show.player.nr')} == {j('select.player.nr')}")
    # REIN wirkt erst, wenn nach RAUS ein anderer Spieler gewählt ist
    bereit = f"bool({raus}) && {raus} != {label}"
    anderes = "${" + f"{team} == 'H' ? {kurz('A')} : {kurz('H')}" + "}"
    return baue_seite(SPIELERGRAFIK, "HB Spieler-Grafik", [
        [spieler(i) for i in range(8)],
        [spieler(i) for i in range(8, 16)],
        [wahl("VORSTEL-\\nLUNG\\n" + GEWAEHLT, vorgestellt, "/api/player/off", "/api/player/on", "befehl",
              [farbe_wenn(vorgestellt, "onair")]),
         api("VORSTEL-\\nLUNG AUS", "player/off", "weg", zeigt("player")),
         api(t_ausdruck("WECHSEL\\nRAUS\\n${" + f"{raus} || {label} || '–'" + "}"), "sub/out", "befehl", ausdruck=True),
         wahl("WECHSEL\\nREIN\\n${" + f"{bereit} ? {label} : '–'" + "}", bereit, "/api/sub/confirm", NICHTS, "weg",
              [farbe_wenn(bereit, "gruen")]),
         api("WECHSEL\\nABBRUCH", "sub/cancel", "weg"),
         api("WECHSEL\\nAUS", "sub/hide", "weg", zeigt("sub")),
         api(t_ausdruck("7M\\nVERFEHLT\\n" + GEWAEHLT), "sevenm/miss", "befehl", zeigt("sevenm"), ausdruck=True),
         taste(t_ausdruck("TEAM ▶\\n" + anderes), [get("/api/select/toggle-team")], "heim",
               [farbe_wenn(f"{team} == 'H'", "gast")], ausdruck=True)],
    ])


def seite_werfen():
    """7-Meter-Werfen: Spieler wählen (für den Namen), dann Ergebnis. Danach ist von selbst das andere Team dran."""
    spieler = gewaehltes_team()

    def wurf(t, text, ergebnis):
        stand = "\\n${" + j(f"shootout.{t}") + "}"
        return api(t_ausdruck("${" + kurz(t) + "}\\n" + text + stand), f"shootout/{t}/{ergebnis}",
                   "gruen" if ergebnis == "goal" else "alarm", ausdruck=True)

    return baue_seite(WERFEN, "HB 7-Meter-Werfen", [
        [spieler(i) for i in range(8)],
        [spieler(i) for i in range(8, 16)],
        [wurf("H", "TOR", "goal"), wurf("H", "VERFEHLT", "miss"), wurf("A", "TOR", "goal"), wurf("A", "VERFEHLT", "miss"),
         api("LETZTER\\nWURF\\nZURÜCK", "shootout/undo", "weg"), api("ANZEIGE", "show/shootout/toggle", an=zeigt("shootout")),
         api("WÜRFE\\nLÖSCHEN\\n(halten)", "shootout/reset", "weg", halten=1000),
         taste(t_ausdruck("TEAM ▶\\n${" + f"{j('select.team')} == 'H' ? {kurz('A')} : {kurz('H')}" + "}"),
               [get("/api/select/toggle-team")], "heim", [farbe_wenn(f"{j('select.team')} == 'H'", "gast")], ausdruck=True)],
    ])


def listentaste(liste, i, pfad, an, text):
    """Taste für Eintrag i einer Grist-Tabelle (leer und schwarz, wenn es ihn nicht gibt)"""
    id_ = j(f"data.{liste}[{i}].id")
    return taste(t_ausdruck("${" + f"{id_} ? {text} : ''" + "}"),
                 [get(t_ausdruck("${" + f"{id_} ? {verbinde(repr(f'/api/{pfad}/'), f'encodeURIComponent({id_})')} : '{NICHTS}'" + "}"), True)],
                 "leer", [farbe_wenn(f"bool({id_})", "befehl"), farbe_wenn(f"bool({id_}) && {an(id_)}", "onair")],
                 ausdruck=True)


def seite_binden():
    def binde(text, art):
        return api(text, f"lowerthird/{art}", an=f"{j('show.lowerthird.key')} == '{art}'")

    def preset(i):
        id_ = j(f"data.presets[{i}].id")
        return listentaste("presets", i, "lowerthird/preset", lambda x: f"{j('show.lowerthird.key')} == {verbinde(repr('preset'), x)}", id_)

    return baue_seite(BINDEN, "HB Bauchbinden", [
        [binde("KOMMEN-\\nTATOR", "komm"), binde("KOMM +\\nEXPERTE", "komm2"), binde("EXPERTE", "experte"),
         binde("REPORTER", "reporter"), api("SCHIEDS-\\nRICHTER", "show/referees/toggle", an=zeigt("referees")),
         None, None, api("BINDE\\nAUS", "lowerthird-off", "alarm")],
        [preset(i) for i in range(8)],
        [preset(i) for i in range(8, 16)],
    ])


def seite_grafik():
    def karte(i):
        text = verbinde(f"{j(f'data.statcards[{i}].nr')} ?? ''", "'\\n'",
                        f"{j(f'data.statcards[{i}].title')} || {j(f'data.statcards[{i}].id')}")
        return listentaste("statcards", i, "statkarte", lambda x: f"{j('show.statkarte.id')} == {x}", text)

    def liste(i, name, titel):
        id_ = j(f"data.{name}[{i}].id")
        return listentaste(name, i, name, lambda x: f"{j(f'show.{name}.id')} == {x}", verbinde(f"'{titel}\\n'", id_))

    return baue_seite(GRAFIK, "HB Grafik", [
        [team_taste("H", "AUF-\\nSTELLUNG\\n{K}", "show/lineup-h/toggle", zeigt("lineupH")),
         team_taste("A", "AUF-\\nSTELLUNG\\n{K}", "show/lineup-a/toggle", zeigt("lineupA")),
         streifen("TORE\\nLETZTE\\nMINUTEN", "show/goals-window/toggle", "goalswindow"),
         *[liste(i, "social", "SOCIAL") for i in range(4)], api("GRIST\\nNEU LADEN", "reload", "weg")],
        [liste(i, "results", "ERGEBNIS") for i in range(8)],
        [karte(i) for i in range(8)],
    ])


def seite_ablauf():
    # Vollbild-Grafiken: jede Taste blendet die anderen aus. Gruppen teilen sich auf dem Server ein Feld,
    # innerhalb einer Gruppe ersetzt "on" den alten Wert (deshalb dort kein "off" schicken).
    aus = {"stand": "fulltime/off", "hz": "show/halftime-stats/off", "end": "show/final-stats/off",
           "top": "show/top-scorers/off", "zeit": "goaltimeline/1/off", "angriff": "attackchart/H/show/off"}

    def vollbild(text, gruppe, pfad, an, farbe="befehl"):
        rest = [get("/api/" + p) for g, p in aus.items() if g != gruppe]
        # goaltimeline/1/off löscht auch Halbzeit 2, attackchart/H/show/off auch Gast
        return taste(text, rest + [get("/api/" + pfad)], farbe, [farbe_wenn(an, "onair")])

    # Halbzeit- und Spielende-Reihe zeigen dieselben Karten, "half"/"final" hält sie auseinander
    def top(phase):
        return vollbild("TOP-TOR-\\nSCHÜTZEN", "top", f"show/top-scorers/{phase}", f"{j('show.topscorers')} == '{phase}'")

    def angriff(t, phase):
        return vollbild("ANGRIFF\\n" + ("HEIM" if t == "H" else "GAST"), "angriff", f"attackchart/{t}/show/{phase}",
                        f"{j('show.attackchart.team')} == '{t}' && {j('show.attackchart.phase')} == '{phase}'", "heim" if t == "H" else "gast")

    alle_aus = taste("ABLAUF\\nAUS", [get("/api/" + p) for p in aus.values()], "alarm")
    return baue_seite(ABLAUF, "HB Ablauf", [
        [taste("HALBZEIT\\n▶", [], "anzeige"),
         vollbild("STAND\\nHALBZEIT", "stand", "fulltime/half", f"{j('show.fulltime.kind')} == 'half'"),
         vollbild("HALBZEIT-\\nSTATISTIK", "hz", "show/halftime-stats/on", zeigt("halftimeStats")),
         top("half"), vollbild("TORE\\n1. HZ", "zeit", "goaltimeline/1/on", f"{j('show.goaltimeline.half')} == 1"),
         angriff("H", "half"), angriff("A", "half"), alle_aus],
        [taste("SPIELENDE\\n▶", [], "anzeige"),
         vollbild("ENDSTAND", "stand", "fulltime/final", f"{j('show.fulltime.kind')} == 'final'"),
         vollbild("END-\\nSTATISTIK", "end", "show/final-stats/on", zeigt("finalStats")),
         top("final"), vollbild("TORE\\n2. HZ", "zeit", "goaltimeline/2/on", f"{j('show.goaltimeline.half')} == 2"),
         angriff("H", "final"), angriff("A", "final")],
        # löscht Spielstand, Uhr und Statistik, deshalb lange halten und abseits der übrigen Tasten
        [api("NEUES\\nSPIEL\\n(2 s halten)", "game/new", "alarm", halten=2000), None,
         api("VERL.\\n1. HZ\\n(halten)", "clock/half/3", "weg", f"{j('clock.half')} == 3", halten=1000),
         api("VERL.\\n2. HZ\\n(halten)", "clock/half/4", "weg", f"{j('clock.half')} == 4", halten=1000), None,
         taste("7-METER-\\nWERFEN ▶", [seite(WERFEN)], "navaktiv")],
    ])


def seite_statistik():
    def reihe(t):
        def quote(a, b):
            return "\\n${" + j(a) + "}/${" + j(b) + "}"
        konter, paraden = quote(f"fastbreaks.{t}.made", f"fastbreaks.{t}.att"), quote(f"saves.{t}.made", f"saves.{t}.shots")
        return [team_taste(t, "{K} KONTER\\nTOR" + konter, f"konter/{t}/made"),
                team_taste(t, "{K} KONTER\\nDANEBEN" + konter, f"konter/{t}/miss"),
                team_taste(t, "{K} TW\\nPARADE" + paraden, f"saves/{t}/made"),
                team_taste(t, "{K} TW\\nGEGENTOR" + paraden, f"saves/{t}/miss"),
                team_taste(t, "{K} PASS +\\n${" + j(f"passes.{t}") + "}/4", f"passes/{t}/plus"),
                team_taste(t, "{K} PÄSSE\\nRESET", f"passes/{t}/reset"),
                # im Time-out des Teams sitzt dort die TTO-Pille, deshalb dann auch orange
                taste(t_ausdruck("${" + kurz(t) + "}\\nPASSIV"), [get(f"/api/passiv/{t}")], "heim" if t == "H" else "gast",
                      rot_orange(f"{j('show.passiv')} == '{t}'", f"{zeigt('scorebug')} && {j('show.timeout.team')} != '{t}'"),
                      ausdruck=True)]

    letzte = j("suspensions[-1:].id") + "[0]"
    name = j("suspensions[-1:].name") + "[0]"
    return baue_seite(STATISTIK, "HB Statistik", [
        reihe("H"), reihe("A"),
        [streifen("KONTER\\nZEIGEN", "show/konter/toggle", "konter"),
         streifen("PARADEN\\nZEIGEN", "show/paraden/toggle", "paraden"),
         None, None,
         api("KONTER\\nRESET\\n(halten)", "konter/reset", "weg", halten=1000),
         api("PARADEN\\nRESET\\n(halten)", "saves/reset", "weg", halten=1000), None,
         taste(t_ausdruck("LETZTE 2 MIN\\nLÖSCHEN\\n${" + name + " || '–'}"),
               [get(t_ausdruck("${" + f"{letzte} ? {verbinde(repr('/api/suspension/end/'), letzte)} : '{NICHTS}'" + "}"), True)],
               "weg", ausdruck=True)],
    ])


def trigger(name, ereignis, aktionen, nr):
    return {"type": "trigger", "options": {"name": name, "enabled": True, "sortOrder": nr}, "actions": aktionen,
            "condition": [], "events": [{"id": nid(), "enabled": True, **ereignis}], "localVariables": []}


def erzeugen(url):
    def zustand():
        return get("/api/state", variable="hb_state", als_text=False)

    seiten = [seite_spiel(), seite_spieler("H"), seite_spieler("A"), seite_binden(), seite_grafik(), seite_ablauf(),
              seite_statistik(), seite_spielergrafik(), seite_werfen()]
    return {
        "version": 12, "type": "full", "companionBuild": "5.1.3+10036-stable-93ea3fa61c",
        "pages": {str(i + 1): s for i, s in enumerate(seiten)},
        "triggers": {
            nid(): trigger("Handball: Zustand holen (jede Sekunde)", {"type": "interval", "options": {"seconds": 1}},
                           [zustand()], 0),
            nid(): trigger("Handball: Zustand holen (nach Tastendruck)", {"type": "button_press", "options": {}},
                           [warte(150), zustand()], 1),
        },
        "triggerCollections": [],
        "custom_variables": {"hb_state": {"description": "Handball: Zustand vom Grafik-Server (JSON)",
                                          "defaultValue": "", "persistCurrentValue": False, "sortOrder": 0}},
        "customVariablesCollections": [], "expressionVariables": {}, "expressionVariablesCollections": [],
        "instances": {VERBINDUNG: {
            "moduleInstanceType": "connection", "moduleId": "generic-http", "moduleVersionId": "3.2.0",
            "updatePolicy": "stable", "sortOrder": 0, "label": "Handball", "isFirstInit": False,
            "config": {"prefix": url.rstrip("/"), "proxyAddress": "", "rejectUnauthorized": True,
                       "insecureHTTPParser": False, "authType": "none"},
            "secrets": {}, "lastUpgradeIndex": 3, "enabled": True}},
        "connectionCollections": [],
    }


if __name__ == "__main__":
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument("--url", default="http://127.0.0.1:3001", help="Adresse des Grafik-Servers aus Sicht von Companion")
    a.add_argument("--aus", default="Handball_generiert.companionconfig",
                   help="Achtung: einen eigenen Export aus Companion nicht überschreiben")
    args = a.parse_args()
    with open(args.aus, "w", encoding="utf-8") as f:
        json.dump(erzeugen(args.url), f, ensure_ascii=False, separators=(",", ":"))
    print(f"geschrieben: {args.aus}")
