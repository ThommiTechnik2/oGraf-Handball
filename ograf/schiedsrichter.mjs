import Bauchbinde from "./bauchbinde.mjs";

// Schiedsrichter: sieht aus wie die Bauchbinde, das Land steht in der Pille.
export default class Schiedsrichter extends Bauchbinde {
  render() {
    const { names, function: funktion, country } = this.data;
    super.render({
      columns: (Array.isArray(names) ? names : []).map((name) => ({ name, function: funktion ?? "Schiedsrichter" })),
      team: country ? { code: country } : null,
    });
    this.$(".main").classList.remove("noflag"); // auch ohne Land derselbe Rand links
  }
}
