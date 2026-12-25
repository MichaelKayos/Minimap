# 59: Ein Ordner je Kern-Erweiterung: erzeugte Verzeichnisse statt vier Listen

**What to build:** Eine neue Kern-Erweiterung braucht einen Ordner für Daten und Haupt-Teil statt vier Listeneinträgen; der Fenster-Teil bleibt im Renderer (E182). Die Verzeichnisse der Kern-Erweiterungen je Prozess werden erzeugt und eingecheckt (E140).

**Type:** task

**Blocked by:** 57, 58, 93, 74, 75, 86, 87, 69, 95

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 10 · Entscheidungen 86, 140, 182

**Anforderungen:** A10

Kein Eintrag der Erlaubnisliste; die Liste fällt in 93. Entschieden mit E182 (Frage F4 der [Erhebung zu den offenen Pull Requests](../../architecture/research/einordnung/i-ueberschneidung-prs.md)): Der Ordner trägt Daten und Haupt-Teil; der Fenster-Teil bleibt im Renderer, wo Pull Request #357 ihn hinlegt.

**Wartet auf die dritte Prüfung des Entwurfs:** zweiter [Bericht](../../architecture/research/einordnung/m-zweite-pruefung-host-dienste.md), Befunde N1 bis N21. Die dritte Fassung der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md) arbeitet sie und die Entscheidungen E209 bis E218 ein; die Kriterien folgen ihr. Die dritte Prüfung vom 25. Dezember 2026 hat die dritte Fassung nicht bestanden: kein P0, drei P1 ([Bericht](../../architecture/research/einordnung/o-dritte-pruefung-host-dienste.md)). Die Antworten des Nutzers stehen in E225 bis E233 und sind in der vierten Fassung eingearbeitet. Die schmale Nachprüfung gegen die drei P1 ist bestanden; das Ticket ist freigegeben (E230).

## Abnahmekriterien

- [ ] `npm run plugins:build` erzeugt die vier Verzeichnisse (`corePlugins`, `corePluginsWithContract`, `mainPlugins`, `rendererPlugins`) aus den Ordnern der Erweiterungen; ein Lint-Test vergleicht den eingecheckten Stand, wie bei `diagrams.mjs`.
  - Prüfung: standard · Lint-Test mit gutem und schlechtem Fall · manual
- [ ] Die Reihenfolge (Rang der Interzeptoren, Reihenfolge im Fenster) steht als Zahl in den Daten der Erweiterung und ist dieselbe wie vorher.
  - Prüfung: standard · Test vergleicht die erzeugte Reihenfolge mit der heutigen · manual
- [ ] `scripts/quality/plugin-removal.json` entsteht aus dem Ordner; die Probe „Entfernen“ läuft für jede Erweiterung.
  - Prüfung: standard · Probe „Entfernen“ je Kern-Erweiterung · manual
- [ ] Ein Beispiel-Plugin, dessen Daten und Haupt-Teil in einem einzigen Ordner liegen, wird ohne weiteren Listeneintrag geladen; sein Fenster-Teil liegt im Renderer (E182).
  - Prüfung: review · Test mit einem Plugin unter `fixtures/` · manual
- [ ] Kein Haupt-Teil erreicht den Kern außerhalb von Diensten, Ports und Operationen: Die Ports der Interaktionen an `core`, `bindGit`, `openMonitor` und die direkten Importe sind weg, und die Grenze aus 93 gilt für jeden erzeugten Eintrag (E140).
  - Prüfung: critical · Grenzprüfung der statischen Qualitätsprüfung ohne Befund an der Grenze; Regeltest mit einer Erweiterung unter `fixtures/`, die den Kern direkt importiert · manual
- [ ] `docs/architecture.md` und `docs/howto/neue-kern-erweiterung.md` sind nachgezogen.
  - Prüfung: standard · Dokumente im Diff · manual

## Comments
