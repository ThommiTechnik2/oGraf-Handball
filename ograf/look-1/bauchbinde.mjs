import { Grafik, esc } from "./basis.mjs";

// Bauchbinde mit 1 bis 4 Namen, wahlweise mit Team-Pille und Statistik-Zeile. Aussehen wie in public/index.html.
export default class Bauchbinde extends Grafik {
  get css() { return `
    .bb { position: absolute; left: 64px; bottom: 90px; display: flex; align-items: center; }
    .flag { display: flex; align-items: center; gap: 10px; border-radius: 30px; padding: 5px 20px 5px 5px; font-weight: 800; font-size: 20px; color: #111; position: relative; z-index: 2; margin-right: -16px; border: 3px solid transparent; background: linear-gradient(#fff,#fff) padding-box, var(--grad) border-box; }
    .circ { width: 34px; height: 34px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 800; color: #fff; }
    .circ img { width: 100%; height: 100%; object-fit: cover; border-radius: 50%; }
    .main { --links: 36px; display: flex; position: relative; background: #000; color: #fff; padding: 14px 30px 14px var(--links); border-radius: 10px; font-size: 24px; white-space: nowrap; }
    .main.noflag { --links: 26px; }
    .main b { font-weight: 800; }
    .sep { color: #888; margin: 0 24px; }
    .sub { background: #fff; color: #111; font-weight: 800; font-size: 12px; letter-spacing: .1em; padding: 5px 16px; border-radius: 0 0 8px 8px; text-transform: uppercase; }
    /* .w ist unsichtbar und macht die Spalte so breit wie die Funktion, damit sich nichts überlappt */
    .col { display: flex; flex-direction: column; }
    .col .w { height: 0; overflow: hidden; visibility: hidden; }
    .col .sub { position: absolute; top: 100%; margin-left: -16px; }
    .col .w .sub { position: static; display: inline-block; margin: 0; padding: 0; }
    .stat { position: absolute; left: calc(var(--links) - 18px); top: calc(100% + 24px); background: #000; color: #fff; font-size: 15px; font-weight: 700; padding: 6px 18px; border-radius: 8px; }
  `; }

  html() {
    return `<div class="bb anim"><div class="flag"><span class="circ"></span><span class="code"></span></div>
      <div class="main"><div class="names" style="display:contents"></div><div class="stat"></div></div></div>`;
  }

  render(daten = this.data) {
    const { columns, team, stat } = daten;
    const cols = (Array.isArray(columns) ? columns : []).filter((c) => c && c.name).slice(0, 4);
    this.$(".bb").classList.toggle("hidden", !cols.length);
    this.$(".names").innerHTML = this.namen(cols);

    const mitTeam = !!(team && (team.code || team.logo));
    this.$(".flag").classList.toggle("hidden", !mitTeam);
    this.$(".main").classList.toggle("noflag", !mitTeam);
    if (mitTeam) {
      this.$(".code").textContent = team.code || "";
      this.wappen(".circ", team);
    }

    this.$(".stat").textContent = stat || "";
    this.$(".stat").classList.toggle("hidden", !stat);
  }

  // Die Funktion beginnt unter dem Vornamen. Haben alle dieselbe Funktion, steht sie nur einmal.
  namen(cols) {
    const tab = (t) => `<span class="sub">${esc(t)}</span>`;
    const gemeinsam = cols.every((c) => c.function === cols[0].function);
    return cols.map((c, i) => {
      const teile = String(c.name).trim().split(/\s+/);
      const nach = teile.pop();
      const funktion = !c.function || (gemeinsam && i) ? "" : (gemeinsam ? "" : `<span class="w">${tab(c.function)}</span>`) + tab(c.function);
      return `<span class="col"><span>${esc(teile.join(" "))} <b>${esc(nach)}</b></span>${funktion}</span>`;
    }).join('<span class="sep">/</span>');
  }
}
