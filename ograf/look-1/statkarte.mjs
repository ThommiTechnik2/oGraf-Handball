import { Grafik, WAPPEN_CSS, esc, liste } from "./basis.mjs";

// Statistik-Karte einer Person, links oben. form = Würfe der Reihe nach, true = Tor.
export default class Statkarte extends Grafik {
  get css() { return `${WAPPEN_CSS}
    .statcard { position: absolute; left: 48px; top: 220px; width: 460px; border-radius: 12px; overflow: hidden; opacity: 0; transform: translateX(-24px); transition: opacity .25s ease, transform .25s ease; box-shadow: 0 10px 34px rgba(0,0,0,.4); }
    .statcard.show { opacity: 1; transform: translateX(0); }
    .sc-header { background: #fff; display: flex; align-items: center; gap: 12px; padding: 14px 18px; }
    .sc-header .flag { width: 36px; height: 36px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 800; color: #fff; }
    .sc-header .sc-nr { font-size: 20px; font-weight: 900; color: #111; }
    .sc-header .sc-name { font-size: 20px; font-weight: 700; color: #111; }
    .sc-title { background: var(--grad); color: #fff; font-weight: 800; font-size: 14px; letter-spacing: .06em; text-transform: uppercase; padding: 7px 18px; }
    .sc-body { background: #15161c; padding: 16px 18px 18px; }
    .sc-row { color: #e6e6e6; font-size: 17px; padding: 5px 0; border-bottom: 1px solid rgba(255,255,255,.08); }
    .sc-row:last-of-type { border-bottom: none; }
    .sc-row b { color: #fff; font-weight: 800; }
    .sc-form { display: flex; gap: 6px; margin: 10px 0 4px; }
    .sc-form .pip { width: 16px; height: 16px; border-radius: 50%; }
    .sc-form .pip.ok { background: #22d3ee; }
    .sc-form .pip.miss { background: #ff2fb0; opacity: .55; }
    .sc-total { margin-top: 10px; display: flex; align-items: center; justify-content: space-between; background: rgba(255,255,255,.06); border-radius: 8px; padding: 9px 16px; }
    .sc-total .num { font-size: 22px; font-weight: 900; color: #fff; }
    .sc-total .pct { font-size: 16px; font-weight: 800; color: #fff; background: var(--grad); padding: 4px 14px; border-radius: 12px; }
  `; }

  html() {
    return `<div class="statcard anim">
      <div class="sc-header"><span class="flag" id="flag"></span><span class="sc-nr" id="nr"></span><span class="sc-name" id="name"></span></div>
      <div class="sc-title" id="title"></div>
      <div class="sc-body"><div class="sc-row" id="line1"></div><div class="sc-row" id="line2"></div><div class="sc-form" id="form"></div>
        <div class="sc-total"><span class="num" id="total"></span><span class="pct" id="pct"></span></div></div></div>`;
  }

  render() {
    const d = this.data;
    this.wappen("#flag", d.team);
    this.text("#nr", d.nr || "–");
    this.text("#name", d.name);
    this.text("#title", d.title);
    for (const k of ["line1", "line2"]) {
      const t = String(d[k] ?? ""), i = t.indexOf(":"); // Text nach dem Doppelpunkt fett
      this.$("#" + k).innerHTML = i < 0 ? esc(t) : `${esc(t.slice(0, i + 1))} <b>${esc(t.slice(i + 1).trim())}</b>`;
      this.zeigen("#" + k, !!t);
    }
    this.$("#form").innerHTML = liste(d.form).map((ok) => `<span class="pip ${ok ? "ok" : "miss"}"></span>`).join("");
    this.text("#total", d.total);
    this.text("#pct", d.pct);
    this.zeigen("#pct", !!d.pct);
  }
}
