import { Grafik, WAPPEN_CSS, esc, liste } from "./basis.mjs";

// Wechsel rechts unten: beim neuesten Paar zuerst RAUS, nach phaseMs dann REIN. Höchstens die letzten vier Paare.
// run zählt die Wechsel: Nur ein neuer Wert startet den Ablauf neu.
export default class Wechsel extends Grafik {
  get css() { return `${WAPPEN_CSS}
    .subcard { position: absolute; right: 64px; bottom: 90px; min-width: 380px; border-radius: 12px; overflow: hidden; opacity: 0; transform: translateX(24px); transition: opacity .25s ease, transform .25s ease, bottom .25s ease; box-shadow: 0 10px 34px rgba(0,0,0,.4); }
    .subcard.show { opacity: 1; transform: translateX(0); }
    .subcard.raised { bottom: 204px; }
    .sub-head { background: #fff; color: #111; display: flex; align-items: center; gap: 12px; padding: 9px 18px; font-size: 20px; font-weight: 800; }
    .sub-head .sub-tag { margin-left: auto; background: var(--grad); color: #fff; font-size: 13px; letter-spacing: .08em; text-transform: uppercase; padding: 5px 16px; border-radius: 13px; }
    .sub-body { background: #15161c; color: #fff; padding: 8px 18px 10px; }
    .sub-pair + .sub-pair { border-top: 1px solid rgba(255,255,255,.14); margin-top: 6px; padding-top: 6px; }
    .sub-row { display: flex; align-items: center; gap: 12px; font-size: 22px; line-height: 34px; white-space: nowrap; transition: opacity .3s ease; }
    .sub-row .nr { min-width: 32px; font-weight: 900; text-align: right; }
    .sub-row .arrow { font-size: 15px; width: 18px; text-align: center; }
    .sub-row.out { color: #b9bdc7; }
    .sub-row.out .arrow { color: #e5202c; }
    .sub-row.in { font-weight: 800; }
    .sub-row.in .arrow { color: #2fc46b; }
    .sub-row.wait { opacity: 0; }
  `; }

  html() {
    return `<div class="subcard anim"><div class="sub-head"><span class="flag" id="flag"></span><span id="team"></span><span class="sub-tag">Wechsel</span></div>
      <div class="sub-body" id="body"></div></div>`;
  }

  render() {
    const { team = {}, pairs, raised, run } = this.data;
    this.$(".subcard").classList.toggle("raised", !!raised);
    this.wappen("#flag", team);
    this.text("#team", team.name);
    const key = JSON.stringify([team, pairs, run]);
    if (this.sichtbar && key === this.key) return;
    this.key = key;
    const paare = liste(pairs).slice(-4);
    const zeile = (p, art, warten) => `<div class="sub-row ${art}${warten ? " wait" : ""}"><span class="arrow">${art === "in" ? "▲" : "▼"}</span><span class="nr">${esc(p?.nr || "–")}</span><span>${esc(p?.name)}</span></div>`;
    this.$("#body").innerHTML = paare.map((p, i) => `<div class="sub-pair">${zeile(p.out, "out")}${zeile(p.in, "in", i === paare.length - 1)}</div>`).join("");
    if (this.sichtbar) this.ablauf();
  }

  schalten(an, sofort) {
    if (an && !this.sichtbar) {
      this.ohneAnimation(true, () => this.$(".sub-pair:last-child .in")?.classList.add("wait"));
      this.ablauf();
    }
    return super.schalten(an, sofort);
  }

  ablauf() {
    clearTimeout(this.timer);
    const phase = Number(this.data.phaseMs ?? 2000);
    this.timer = setTimeout(() => this.root.querySelectorAll(".wait").forEach((e) => e.classList.remove("wait")), Math.min(phase >= 0 ? phase : 2000, 5000));
  }

  aufraeumen() { clearTimeout(this.timer); }
}
