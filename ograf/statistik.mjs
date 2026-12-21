import { Vollbild, esc } from "./vollbild.mjs";
import { liste } from "./basis.mjs";

// Statistik-Tabelle beider Teams, für Halbzeit und Spielende
export default class Statistik extends Vollbild {
  get css() { return `${super.css}
    .stat-row { display: flex; align-items: center; gap: 18px; padding: 9px 0; }
    .stat-row .stat-val { min-width: 150px; text-align: center; background: #fff; color: #111; font-weight: 800; font-size: 17px; border-radius: 16px; padding: 7px 10px; }
    .stat-row .stat-label { flex: 1; text-align: center; font-size: 16px; font-weight: 700; color: #cfd2d8; }
  `; }

  render() {
    this.kopf();
    this.text("#pill", this.data.title ?? "Statistik");
    this.$("#body").innerHTML = liste(this.data.rows).map((r) =>
      `<div class="stat-row"><span class="stat-val">${esc(r.home || "–")}</span><span class="stat-label">${esc(r.label)}</span><span class="stat-val">${esc(r.away || "–")}</span></div>`).join("");
  }
}
