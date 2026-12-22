import { Grafik, WAPPEN_CSS, esc, liste } from "./basis.mjs";

// 7-Meter-Werfen über dem Spielstand: bis zu fünf Würfe je Team als Punkte (true = Tor, false = verfehlt)
export default class Siebenmeter extends Grafik {
  get animMs() { return 300; }
  get css() { return `${WAPPEN_CSS}
    .shootout { position: absolute; left: 50%; bottom: 164px; min-width: 620px; border-radius: 14px; overflow: hidden; background: #15161c; opacity: 0; transform: translate(-50%, 16px); transition: opacity .3s ease, transform .3s ease; box-shadow: 0 12px 40px rgba(0,0,0,.45); }
    .shootout.show { opacity: 1; transform: translate(-50%, 0); }
    .so-head { background: var(--grad); color: #fff; display: flex; justify-content: space-between; font-size: 16px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; padding: 8px 24px; }
    .so-row { display: flex; align-items: center; gap: 16px; padding: 10px 24px; color: #fff; }
    .so-row + .so-row { border-top: 1px solid rgba(255,255,255,.1); }
    .so-row .flag { width: 40px; height: 40px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 800; color: #fff; border: 2px solid #fff; overflow: hidden; }
    .so-code { width: 76px; font-size: 26px; font-weight: 900; }
    .so-dots { display: flex; gap: 10px; }
    .so-dot { width: 30px; height: 30px; box-sizing: border-box; border-radius: 50%; border: 2px solid rgba(255,255,255,.35); display: flex; align-items: center; justify-content: center; font-size: 18px; font-weight: 900; line-height: 1; }
    .so-dot.made { background: #2e9e5b; border-color: #2e9e5b; }
    .so-dot.miss { background: #d0213c; border-color: #d0213c; }
    .so-name { flex: 1; font-size: 18px; color: #c9ccd4; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 190px; }
    .so-goals { min-width: 40px; margin-left: auto; text-align: right; font-size: 36px; font-weight: 900; }
    .so-row.lost { opacity: .5; }
  `; }

  html() {
    return `<div class="shootout anim"><div class="so-head"><span>7-Meter-Werfen</span><span id="note"></span></div>
      <div class="so-row" id="home"></div><div class="so-row" id="away"></div></div>`;
  }

  render() {
    this.text("#note", this.data.note);
    for (const seite of ["home", "away"]) {
      const t = this.data[seite] || {}, wuerfe = liste(t.throws);
      const punkte = [0, 1, 2, 3, 4].map((i) => {
        const w = wuerfe[i];
        return `<span class="so-dot ${w === undefined ? "" : w ? "made" : "miss"}">${w === false ? "×" : ""}</span>`;
      }).join("");
      this.$("#" + seite).classList.toggle("lost", !!t.lost);
      this.$("#" + seite).innerHTML = `<span class="flag"></span><span class="so-code">${esc(t.code)}</span><span class="so-dots">${punkte}</span><span class="so-name">${esc(t.lastThrow)}</span><span class="so-goals">${esc(t.goals ?? 0)}</span>`;
      this.wappen(`#${seite} .flag`, t);
    }
  }
}
