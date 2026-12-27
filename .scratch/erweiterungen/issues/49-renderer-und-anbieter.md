# 49: Anbieter und Aktivierungsstatus im Fenster angleichen

**What to build:** Renderer, Einstellungen und Hauptprozess zeigen dieselbe Instanz, denselben Zustand und dieselben verfügbaren Beiträge.

**Type:** task

**Plan:** [Umsetzungsplan · C](../../architecture/specs/plugin-app-core.md#c-gemeinsamer-stand) · [Review · Integration](../../architecture/research/plugin-app-core/README.md)

**Blocked by:** 48

**Status:** needs-triage

## Umfang

Gemeinsamer Integrationsstand aus #288 und #289. In src/renderer/src/plugins, extensions, frame und stores die ID-Zuordnung aus 47 mit der Instanzauswahl aus 46 verbinden. Die App darf beim Anzeigen der Bibliothek keinen fachlichen Start auslösen. Menü und Einstellungen lesen den gemeinsamen Status.

## Abnahmekriterien

- [ ] Registriert, startbereit, aktiv, fehlgeschlagen und abgeschaltet sind unterscheidbar. Das Fenster nennt die tatsächlich ausgewählte Instanz.
  - Prüfung: review · Zwei Ordner in wechselnder Reihenfolge zeigen dieselbe Anbieterwahl wie der Hauptprozess. Die Prüfung umfasst beide Sprachen. · studio
- [ ] Bei fehlender Abhängigkeit, Widerruf und Neustart verschwinden ungültige Einträge. Vorhandene Arbeit bleibt geschützt.
  - Prüfung: review · Ein abgemeldeter Anbieter erhält keine neue Aktion. Wiederanmelden erzeugt genau einen Beitrag und stellt den Tastaturfokus wieder her. · studio
- [ ] Git bleibt ohne Schalter, optionale Erweiterungen behalten die getroffene Auswahl.
  - Prüfung: review · Ein Fensterwechsel reaktiviert keine deaktivierte Erweiterung und startet keinen inaktiven Anbieter allein für seine Beschriftung. · studio

## Comments

22.12.2026 · Die Fensterbeiträge für Modell, Assistenten, Worktrees, Inbox und Pull Requests wurden an das Register gebunden. Der Abgleich aller Aktivierungszustände und die manuelle Fokusprüfung bleiben offen. [Integrationsstand und Prüfprotokoll](../../studio-ecs/research/integration-292.md#prüfprotokoll).

21.12.2026 · Vor der Triage den Zielstand prüfen. Ist die Korrektur dort bereits enthalten, mit dem angegebenen Gegenfall belegen und keine zweite Implementation anlegen.
