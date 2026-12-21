import { Grafik, WAPPEN_CSS, esc } from "./basis.mjs";

// Gemeinsame Basis der Vollbild-Karten: Rahmen, Kopf und Titel-Pille. Eine Karte liefert inhalt() und karte().
export class Vollbild extends Grafik {
  get animMs() { return 300; }
  get css() { return `${WAPPEN_CSS}
    .bigcard { position: absolute; left: 50%; top: 110px; width: 1350px; transform: translateX(-50%) translateY(16px); opacity: 0; transition: opacity .3s ease, transform .3s ease; border-radius: 14px; overflow: hidden; box-shadow: 0 16px 50px rgba(0,0,0,.5); }
    .bigcard.show { opacity: 1; transform: translateX(-50%); }
    .bc-header { background: #fff; display: flex; align-items: center; justify-content: space-between; padding: 26px 46px; position: relative; gap: 20px; }
    .bc-header.single { justify-content: flex-start; }
    .bc-team { font-size: 34px; font-weight: 900; color: #111; }
    .bc-mid { display: flex; align-items: center; gap: 18px; text-align: center; }
    .bc-mid .bc-tag { font-size: 14px; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; color: #777; }
    .bc-mid .bc-score { font-size: 38px; font-weight: 900; color: #111; }
    .bc-flag { width: 50px; height: 50px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 13px; font-weight: 800; color: #fff; overflow: hidden; }
    .bc-flag img { width: 100%; height: 100%; object-fit: cover; border-radius: 50%; }
    .bc-pill-row { background: #fff; display: flex; justify-content: center; padding-bottom: 14px; position: relative; }
    .bc-pill { background: var(--grad); color: #fff; font-weight: 800; font-size: 14px; letter-spacing: .08em; text-transform: uppercase; padding: 8px 28px; border-radius: 16px; }
    .bc-body { background: #15161c; padding: 30px 46px 38px; color: #fff; min-height: 120px; }
    .links { justify-content: flex-start; padding-left: 46px; }
  `; }
  get einTeam() { return false; } // true: Kopf mit nur einem Team bzw. Titel, linksbündig
  inhalt() { return ""; }

  html() {
    const kopf = this.einTeam
      ? `<div class="bc-header single"><span class="bc-flag" id="flag"></span><span class="bc-team" id="team"></span></div>`
      : `<div class="bc-header"><span class="bc-team" id="teamH"></span>
          <div class="bc-mid"><span class="bc-flag" id="flagH"></span><div><div class="bc-tag" id="tag"></div><div class="bc-score" id="score"></div></div><span class="bc-flag" id="flagA"></span></div>
          <span class="bc-team" id="teamA"></span></div>`;
    return `<div class="bigcard anim">${kopf}
      <div class="bc-pill-row${this.einTeam ? " links" : ""}"><span class="bc-pill" id="pill"></span></div>
      <div class="bc-body" id="body">${this.inhalt()}</div></div>`;
  }

  // Kopf mit beiden Teams, Spielstand und Zeile darüber (z. B. "Spielende")
  kopf() {
    const { home = {}, away = {}, tag } = this.data;
    this.text("#teamH", home.name);
    this.text("#teamA", away.name);
    this.wappen("#flagH", home);
    this.wappen("#flagA", away);
    this.text("#score", `${home.score ?? 0}-${away.score ?? 0}`);
    this.text("#tag", tag);
  }
}

export { esc };
