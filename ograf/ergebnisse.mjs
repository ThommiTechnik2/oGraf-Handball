import { Vollbild, esc } from "./vollbild.mjs";
import { liste } from "./basis.mjs";

// Ergebnis-Tabelle. Ohne Tore wird ein Spiel als offen gezeigt.
export default class Ergebnisse extends Vollbild {
  get einTeam() { return true; }
  get css() { return `${super.css}
    .res-row { display: flex; align-items: center; gap: 26px; background: #20222c; border-radius: 10px; padding: 9px 26px; margin-top: 8px; font-size: 24px; font-weight: 700; }
    .res-row:first-child { margin-top: 0; }
    .res-row .res-team { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .res-row .res-home { text-align: right; }
    .res-row .res-score { min-width: 130px; text-align: center; background: #fff; color: #111; font-weight: 900; border-radius: 18px; padding: 4px 18px; font-variant-numeric: tabular-nums; }
    .res-row .res-score.open { background: rgba(255,255,255,.14); color: #cfd2d8; }
    .res-many .res-row { padding: 4px 26px; margin-top: 6px; font-size: 20px; }
  `; }

  render() {
    const { title, logo, rows } = this.data, spiele = liste(rows);
    this.text("#team", title);
    this.zeigen("#flag", !!logo);
    this.wappen("#flag", { logo });
    this.text("#pill", "Ergebnisse");
    const da = (v) => String(v ?? "").trim() !== "";
    this.$("#body").classList.toggle("res-many", spiele.length > 9);
    this.$("#body").innerHTML = spiele.map((r) => {
      const gespielt = da(r.homeScore) && da(r.awayScore);
      return `<div class="res-row"><span class="res-team res-home">${esc(r.home)}</span><span class="res-score${gespielt ? "" : " open"}">${gespielt ? `${esc(r.homeScore)}:${esc(r.awayScore)}` : "–:–"}</span><span class="res-team">${esc(r.away)}</span></div>`;
    }).join("");
  }
}
