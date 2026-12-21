import { Grafik, WAPPEN_CSS, esc, liste } from "./basis.mjs";

// Vorstellung einer Person, grosse Karte links. Foto, Erfolge und Werte erscheinen nur, wenn sie da sind.
export default class Vorstellung extends Grafik {
  get animMs() { return 300; }
  get css() { return `${WAPPEN_CSS}
    .playercard { position: absolute; left: 64px; bottom: 170px; display: flex; min-width: 640px; border-radius: 14px; overflow: hidden; opacity: 0; transform: translateX(-24px); transition: opacity .3s ease, transform .3s ease; box-shadow: 0 16px 50px rgba(0,0,0,.5); }
    .playercard.show { opacity: 1; transform: translateX(0); }
    .pc-photo { width: 230px; min-height: 260px; background: #2b2e32 center top / cover no-repeat; }
    .pc-main { flex: 1; display: flex; flex-direction: column; background: #15161c; }
    .pc-head { background: #fff; color: #111; display: flex; align-items: center; gap: 24px; padding: 20px 34px 16px; }
    .pc-nr { font-size: 76px; font-weight: 900; line-height: 1; }
    .pc-first { font-size: 26px; line-height: 30px; }
    .pc-last { font-size: 42px; font-weight: 900; line-height: 44px; white-space: nowrap; }
    .pc-pos { background: var(--grad); color: #fff; font-size: 17px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; padding: 7px 34px; }
    .pc-team { display: flex; align-items: center; gap: 12px; color: #fff; font-size: 22px; font-weight: 700; padding: 16px 34px; }
    .pc-honours { width: 0; min-width: 100%; padding: 0 34px 18px; color: #fff; font-size: 19px; line-height: 25px; }
    .pc-honours span { display: block; font-size: 13px; line-height: 20px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #b9bdc7; }
    .pc-honours div { white-space: pre-line; overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; }
    .pc-stats { display: flex; gap: 12px; padding: 0 34px 22px; }
    .pc-stat { flex: 1; background: rgba(255,255,255,.07); color: #fff; border-radius: 10px; padding: 9px 14px; text-align: center; }
    .pc-stat b { display: block; font-size: 30px; font-weight: 900; }
    .pc-stat span { font-size: 13px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #b9bdc7; }
  `; }

  html() {
    return `<div class="playercard anim"><div class="pc-photo" id="photo"></div><div class="pc-main">
      <div class="pc-head"><span class="pc-nr" id="nr"></span><div><div class="pc-first" id="first"></div><div class="pc-last" id="last"></div></div></div>
      <div class="pc-pos" id="position"></div>
      <div class="pc-team"><span class="flag" id="flag"></span><span id="team"></span></div>
      <div class="pc-honours" id="honours"><span>Erfolge</span><div id="honoursText"></div></div>
      <div class="pc-stats" id="stats"></div></div></div>`;
  }

  render() {
    const d = this.data, team = d.team || {}, stats = liste(d.stats), honours = String(d.honours ?? "").trim();
    this.text("#nr", d.nr);
    this.text("#first", d.first);
    this.text("#last", String(d.last ?? "").toUpperCase());
    this.text("#position", d.position);
    this.text("#team", team.name);
    this.wappen("#flag", team);
    this.zeigen("#photo", !!d.photo);
    this.$("#photo").style.backgroundImage = d.photo ? `url("${String(d.photo).replace(/["\\\n]/g, encodeURIComponent)}")` : "";
    this.zeigen("#honours", !!honours);
    this.text("#honoursText", honours);
    this.zeigen("#stats", !!stats.length);
    this.$("#stats").innerHTML = stats.map((s) => `<div class="pc-stat"><b>${esc(s.value)}</b><span>${esc(s.label)}</span></div>`).join("");
  }
}
