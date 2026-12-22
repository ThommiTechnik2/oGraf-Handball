import { Vollbild, esc } from "./vollbild.mjs";
import { liste } from "./basis.mjs";

// Beste Werferinnen/Werfer beider Teams, höchstens fünf je Team
export default class Torschuetzen extends Vollbild {
  get css() { return `${super.css}
    .scorer-cols { display: flex; gap: 60px; }
    .scorer-col { flex: 1; display: flex; flex-direction: column; gap: 10px; }
    .scorer-row { display: flex; align-items: center; gap: 14px; background: #20222c; border-radius: 10px; padding: 10px 18px; }
    .scorer-row .nr { font-size: 22px; font-weight: 900; min-width: 32px; }
    .scorer-row .name { flex: 1; font-size: 19px; }
    .scorer-row .name b { font-weight: 800; }
    .scorer-row .goals { background: #fff; color: #111; font-weight: 800; font-size: 16px; border-radius: 14px; padding: 4px 16px; }
  `; }

  inhalt() { return `<div class="scorer-cols"><div class="scorer-col" id="colH"></div><div class="scorer-col" id="colA"></div></div>`; }

  render() {
    this.kopf();
    this.text("#pill", this.data.title ?? "Top-Torschützen");
    this.$("#colH").innerHTML = this.spalte(this.data.scorersHome);
    this.$("#colA").innerHTML = this.spalte(this.data.scorersAway);
  }

  spalte(scorers) {
    return liste(scorers).slice(0, 5).map((s) =>
      `<div class="scorer-row"><span class="nr">${esc(s.nr)}</span><span class="name">${esc(s.first)} <b>${esc(String(s.name ?? "").toUpperCase())}</b></span><span class="goals">${esc(s.goals)}</span></div>`).join("")
      || `<div class="scorer-row"><span class="name">keine Tore</span></div>`;
  }
}
