// Gemeinsame Basis der oGraf-Grafiken (EBU OGraf v1, Web Component).
// Regeln: https://github.com/ebu/ograf/blob/main/v1/specification/docs/Specification.md
// Eine Grafik erbt davon und liefert css, html() und render(). Elemente mit der Klasse "anim" bekommen
// beim Einblenden die Klasse "show".

export const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export const liste = (v) => (Array.isArray(v) ? v : []);
export const uhr = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const OK = { statusCode: 200 };

const BASIS_CSS = `
  :host { position: absolute; inset: 0; display: block; pointer-events: none; font-family: "Arial Narrow", Arial, sans-serif; line-height: normal; text-align: left;
    --grad: linear-gradient(90deg, #ff2fb0, #22d3ee); }
  * { box-sizing: border-box; }
  .hidden { display: none !important; }
  .anim { opacity: 0; transform: translateY(14px); transition: opacity .25s ease, transform .25s ease; }
  .anim.show { opacity: 1; transform: translateY(0); }
  .sofort, .sofort * { transition: none !important; animation: none !important; }
`;

export class Grafik extends HTMLElement {
  constructor() {
    super();
    this.root = this.attachShadow({ mode: "open" });
    this.data = {};
    this.step = undefined; // undefined = nicht auf Sendung, 0 = sichtbar (stepCount 1)
  }
  get animMs() { return 250; } // Dauer der Ein-/Ausblendung, muss zu css und Manifest passen
  get css() { return ""; }
  html() { return ""; } // Aufbau, einmal beim Laden
  render() {}           // this.data in den Aufbau schreiben
  aufraeumen() {}       // Timer stoppen
  get sichtbar() { return this.step !== undefined; }
  $(sel) { return this.root.querySelector(sel); }
  text(sel, t) { const e = this.$(sel), neu = String(t ?? ""); if (e.textContent !== neu) e.textContent = neu; }
  zeigen(sel, an) { this.$(sel).classList.toggle("hidden", !an); }

  // Vereinslogo, sonst farbiger Kreis mit Kürzel. team = { code, color, logo }
  wappen(sel, team) {
    const { code, color, logo } = team || {};
    const e = this.$(sel);
    e.style.background = logo ? "transparent" : color || "#555";
    e.innerHTML = logo ? `<img src="${esc(logo)}" alt="">` : esc(code);
  }

  async load({ data } = {}) {
    this.aufraeumen();
    this.data = { ...(data || {}) };
    this.step = undefined;
    this.root.innerHTML = `<style>${BASIS_CSS}${this.css}</style><div class="buehne">${this.html()}</div>`;
    this.ohneAnimation(true, () => this.render());
    return OK;
  }

  async dispose() {
    this.aufraeumen();
    this.step = undefined;
    this.root.innerHTML = "";
    return OK;
  }

  // Zielschritt: goto geht vor, sonst aktueller Schritt + delta. Ab Schritt 1 ist die Grafik zu Ende.
  async playAction({ goto, delta = 1, skipAnimation = false } = {}) {
    const ziel = goto !== undefined && goto >= 0 ? goto : Math.max(0, (this.step ?? -1) + delta);
    if (ziel >= 1) {
      await this.schalten(false, skipAnimation);
      return { ...OK, currentStep: undefined };
    }
    await this.schalten(true, skipAnimation);
    return { ...OK, currentStep: 0 };
  }

  async stopAction({ skipAnimation = false } = {}) {
    await this.schalten(false, skipAnimation);
    return OK;
  }

  // Nur mitgeschickte Felder ändern sich, die übrigen bleiben stehen.
  // render() gibt die Dauer einer dabei gestarteten Animation zurück, sonst nichts.
  async updateAction({ data, skipAnimation = false } = {}) {
    this.data = { ...this.data, ...(data || {}) };
    const dauer = this.ohneAnimation(skipAnimation, () => this.render());
    if (dauer && !skipAnimation) await wait(dauer);
    return OK;
  }

  async customAction({ id } = {}) {
    return { statusCode: 404, statusMessage: `Unbekannte Aktion: ${id}` };
  }

  async schalten(an, sofort) {
    const wechsel = an !== this.sichtbar;
    this.step = an ? 0 : undefined;
    const b = this.$(".buehne");
    if (!b) return;
    void b.offsetWidth; // Reflow, damit die Animation sauber startet
    this.ohneAnimation(sofort, () => b.querySelectorAll(".anim").forEach((e) => e.classList.toggle("show", an)));
    if (wechsel && !sofort) await wait(this.animMs);
  }

  // Führt fn aus. Bei sofort = true springen dabei alle Übergänge direkt ans Ende.
  ohneAnimation(sofort, fn) {
    const b = this.$(".buehne");
    if (!sofort) return fn();
    b.classList.add("sofort");
    this.sofort = true;
    try { return fn(); } finally {
      void b.offsetWidth;
      this.sofort = false;
      b.classList.remove("sofort");
    }
  }
}

// Grundform des runden Wappens, die Grafiken passen Grösse und Rand an
export const WAPPEN_CSS = `
    .flag { width: 38px; height: 38px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 800; color: #fff; border: 2px solid #fff; box-shadow: 0 0 0 1px rgba(0,0,0,.15); overflow: hidden; }
    .flag img, .circ img { width: 100%; height: 100%; object-fit: cover; border-radius: 50%; }
`;
