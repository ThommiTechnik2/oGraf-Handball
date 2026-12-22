import { Grafik, esc } from "./basis.mjs";

const ICONS = {
  web: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17 7h.01"/>',
  video: '<rect x="2" y="5" width="20" height="14" rx="4"/><path d="M10 9l5 3-5 3z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  hashtag: '<path d="M4 9h16M4 15h16M10 3L8 21M16 3l-2 18"/>',
};

// Social-Balken rechts unten, 1 bis 2 Zeilen. Icon = Name aus ICONS oder Bildadresse.
export default class Social extends Grafik {
  get css() { return `
    .social { position: absolute; right: 64px; bottom: 90px; border-radius: 12px; padding: 3px; background: var(--grad); }
    .in { background: #000; color: #fff; border-radius: 9px; padding: 12px 28px; }
    .line { display: flex; align-items: center; gap: 14px; font-size: 24px; font-weight: 800; line-height: 36px; white-space: nowrap; }
    .line + .line { font-size: 19px; font-weight: 600; line-height: 30px; }
    .line svg, .line img { width: 28px; height: 28px; flex: none; object-fit: contain; }
    .line svg { fill: none; stroke: #22d3ee; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  `; }

  html() { return `<div class="social anim"><div class="in"></div></div>`; }

  render() {
    const lines = (Array.isArray(this.data.lines) ? this.data.lines : []).filter((l) => l && String(l.text ?? "").trim()).slice(0, 2);
    this.$(".social").classList.toggle("hidden", !lines.length);
    this.$(".in").innerHTML = lines.map((l) => `<div class="line">${this.icon(l)}<span>${esc(l.text)}</span></div>`).join("");
  }

  icon({ icon, text }) {
    const name = String(icon ?? "").trim(), klein = name.toLowerCase();
    if (klein === "hashtag" && String(text).trim().startsWith("#")) return ""; // sonst stünde das # doppelt
    if (Object.hasOwn(ICONS, klein)) return `<svg viewBox="0 0 24 24">${ICONS[klein]}</svg>`;
    return /[./]/.test(name) ? `<img src="${esc(name)}" alt="">` : "";
  }
}
