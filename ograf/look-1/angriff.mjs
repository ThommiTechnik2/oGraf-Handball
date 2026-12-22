import { Vollbild, esc } from "./vollbild.mjs";
import { liste } from "./basis.mjs";

// Angriffsauswertung eines Teams: vier Werte links, sieben Wurfzonen von links nach rechts um das Tor
const ZONEN = [["4%", "78%"], ["15%", "46%"], ["32%", "18%"], ["50%", "6%"], ["68%", "18%"], ["85%", "46%"], ["96%", "78%"]];

export default class Angriff extends Vollbild {
  get einTeam() { return true; }
  get css() { return `${super.css}
    .attack-wrap { display: flex; gap: 40px; }
    .attack-list { width: 340px; display: flex; flex-direction: column; gap: 10px; }
    .attack-list .al-row { display: flex; align-items: center; justify-content: space-between; background: #20222c; border-radius: 10px; padding: 10px 16px; }
    .attack-list .al-label { font-size: 16px; font-weight: 700; color: #cfd2d8; }
    .attack-list .al-val { background: #fff; color: #111; font-weight: 800; font-size: 15px; border-radius: 14px; padding: 5px 14px; min-width: 90px; text-align: center; }
    .attack-fan { flex: 1; position: relative; height: 420px; }
    .attack-fan .goal-icon { position: absolute; left: 50%; bottom: 10px; transform: translateX(-50%); width: 90px; height: 54px; border: 5px solid #aaa; border-bottom: none; border-radius: 4px 4px 0 0; }
    .attack-fan .zone-pill { position: absolute; transform: translate(-50%, -50%); background: #fff; color: #111; font-weight: 800; font-size: 15px; border-radius: 14px; padding: 6px 14px; white-space: nowrap; }
  `; }

  inhalt() {
    return `<div class="attack-wrap"><div class="attack-list" id="liste"></div>
      <div class="attack-fan"><div class="goal-icon"></div><div id="zonen"></div></div></div>`;
  }

  render() {
    const { team = {}, title, fastbreak, sevenm, breakthrough, longdistance, zones } = this.data;
    this.text("#team", team.name);
    this.wappen("#flag", team);
    this.text("#pill", title ?? "Angriffsauswertung");
    this.$("#liste").innerHTML = [["Konter", fastbreak], ["7-Meter", sevenm], ["Durchbruch", breakthrough], ["Distanzwurf", longdistance]]
      .map(([l, v]) => `<div class="al-row"><span class="al-label">${l}</span><span class="al-val">${esc(v || "–")}</span></div>`).join("");
    const z = liste(zones);
    this.$("#zonen").innerHTML = ZONEN.map(([x, y], i) => `<div class="zone-pill" style="left:${x};top:${y}">${esc(z[i] || "–")}</div>`).join("");
  }
}
