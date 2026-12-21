import { Grafik, WAPPEN_CSS, esc, liste } from "./basis.mjs";

// Aufstellung eines Teams in zwei Spalten, darunter Trainer/in
export default class Aufstellung extends Grafik {
  get animMs() { return 300; }
  get css() { return `${WAPPEN_CSS}
    .lineup { position: absolute; top: 50%; left: 50%; width: 1200px; transform: translate(-50%, -50%) translateY(16px); opacity: 0; transition: opacity .3s ease, transform .3s ease; border-radius: 14px; overflow: hidden; box-shadow: 0 12px 40px rgba(0,0,0,.45); }
    .lineup.show { opacity: 1; transform: translate(-50%, -50%); }
    .lu-header { background: #fff; display: flex; align-items: center; gap: 22px; padding: 22px 36px; }
    .lu-header .flag { width: 56px; height: 56px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 15px; font-weight: 800; color: #fff; border: 3px solid #fff; box-shadow: 0 0 0 2px #ddd; }
    .lu-header .name { font-size: 40px; font-weight: 900; letter-spacing: .02em; color: #111; text-transform: uppercase; }
    .lu-pill-row { background: #fff; display: flex; justify-content: flex-start; align-items: flex-start; padding-left: 36px; height: 0; position: relative; }
    .lu-pill { position: relative; top: -16px; line-height: 18px; display: inline-block; background: var(--grad); color: #fff; font-weight: 800; font-size: 16px; letter-spacing: .08em; padding: 7px 26px; border-radius: 16px; text-transform: uppercase; }
    .lu-body { background: #15161c; background-image: repeating-linear-gradient(135deg, rgba(255,255,255,.035) 0 2px, transparent 2px 36px); display: flex; padding: 34px 36px 24px; gap: 30px; }
    .lu-col { flex: 1; display: flex; flex-direction: column; gap: 4px; }
    .lu-row { display: flex; align-items: baseline; gap: 14px; padding: 9px 14px; border-radius: 6px; }
    .lu-row:nth-child(odd) { background: rgba(255,255,255,.06); }
    .lu-row .nr { font-size: 26px; font-weight: 900; color: #fff; min-width: 34px; }
    .lu-row .first { font-size: 22px; font-weight: 400; color: #e6e6e6; }
    .lu-row .last { font-size: 22px; font-weight: 800; color: #fff; }
    .lu-coach { background: #15161c; display: flex; justify-content: center; align-items: center; gap: 14px; padding: 6px 0 24px; }
    .lu-coach .pill { background: var(--grad); color: #fff; font-weight: 800; font-size: 14px; letter-spacing: .08em; padding: 6px 18px; border-radius: 14px; text-transform: uppercase; }
    .lu-coach .name { color: #fff; font-size: 20px; }
    .lu-coach .name b { font-weight: 800; }
  `; }

  html() {
    return `<div class="lineup anim">
      <div class="lu-header"><span class="flag" id="flag"></span><span class="name" id="team"></span></div>
      <div class="lu-pill-row"><span class="lu-pill" id="pill"></span></div>
      <div class="lu-body"><div class="lu-col" id="col1"></div><div class="lu-col" id="col2"></div></div>
      <div class="lu-coach"><span class="pill" id="coachRole"></span><span class="name" id="coach"></span></div></div>`;
  }

  render() {
    const { team = {}, title, players, coach, coachRole } = this.data, alle = liste(players);
    this.wappen("#flag", team);
    this.text("#team", team.name);
    this.text("#pill", title ?? "Aufstellung");
    const haelfte = Math.ceil(alle.length / 2);
    const zeile = (p) => `<div class="lu-row"><span class="nr">${esc(p.nr || "–")}</span><span class="first">${esc(p.first)}</span> <span class="last">${esc(p.last)}</span></div>`;
    this.$("#col1").innerHTML = alle.slice(0, haelfte).map(zeile).join("");
    this.$("#col2").innerHTML = alle.slice(haelfte).map(zeile).join("");
    this.text("#coachRole", coachRole || "Trainer");
    this.$("#coach").innerHTML = String(coach ?? "").split(/(\S+)$/).map((t, i) => (i === 1 ? `<b>${esc(t)}</b>` : esc(t))).join("");
  }
}
