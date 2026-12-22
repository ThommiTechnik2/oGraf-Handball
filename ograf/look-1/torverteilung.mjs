import { Vollbild } from "./vollbild.mjs";
import { liste } from "./basis.mjs";

// Tore je Minute einer Halbzeit als Balken. goalsHome/goalsAway: Anzahl Tore je Minute, ab Minute 0.
export default class Torverteilung extends Vollbild {
  get css() { return `${super.css}
    .timeline { position: relative; padding-left: 70px; }
    .timeline .tl-axis { display: flex; justify-content: space-between; border-bottom: 2px solid #3a3e4a; padding-bottom: 10px; margin-bottom: 4px; font-size: 14px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; color: #9aa0ad; }
    .timeline .tl-rows { background: #20222c; border-radius: 10px; padding: 10px 0; }
    .timeline .tl-row { display: flex; align-items: center; height: 70px; position: relative; }
    .timeline .tl-flag { position: absolute; left: -70px; width: 44px; height: 44px; border-radius: 50%; overflow: hidden; }
    .timeline .tl-flag img { width: 100%; height: 100%; object-fit: cover; }
    .timeline .tl-bars { flex: 1; height: 100%; position: relative; }
    .timeline .tl-bar { position: absolute; bottom: 50%; width: 14px; border-radius: 3px 3px 0 0; }
    .timeline .tl-row.away .tl-bar { bottom: auto; top: 50%; border-radius: 0 0 3px 3px; }
    .timeline .tl-row.home .tl-bar { background: #fff; }
    .timeline .tl-row.away .tl-bar { background: #2b6bf2; }
    .timeline .tl-mid { position: absolute; left: 0; right: 0; top: 50%; height: 1px; background: #3a3e4a; }
  `; }

  inhalt() {
    return `<div class="timeline"><div class="tl-axis" id="axis"></div><div class="tl-rows">
      <div class="tl-row home"><span class="tl-flag" id="tlFlagH"></span><div class="tl-bars" id="barsH"></div></div>
      <div class="tl-mid"></div>
      <div class="tl-row away"><span class="tl-flag" id="tlFlagA"></span><div class="tl-bars" id="barsA"></div></div>
    </div></div>`;
  }

  render() {
    this.kopf();
    this.text("#pill", this.data.title ?? "1. Halbzeit");
    const min = Number(this.data.minutes) || 30;
    this.$("#axis").innerHTML = ["START", `${Math.round(min / 3)} MIN`, `${Math.round((min / 3) * 2)} MIN`, `${min} MIN`].map((t) => `<span>${t}</span>`).join("");
    this.wappen("#tlFlagH", this.data.home);
    this.wappen("#tlFlagA", this.data.away);
    const h = liste(this.data.goalsHome).map(Number), a = liste(this.data.goalsAway).map(Number);
    const max = Math.max(1, ...h, ...a);
    const balken = (arr) => arr.map((n, i) => (n > 0 && i <= min ? `<div class="tl-bar" style="left:${(i / min) * 100}%;height:${(n / max) * 100}%"></div>` : "")).join("");
    this.$("#barsH").innerHTML = balken(h);
    this.$("#barsA").innerHTML = balken(a);
  }
}
