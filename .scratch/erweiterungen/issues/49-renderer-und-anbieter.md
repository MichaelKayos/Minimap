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

01.01.2027 · Folgearbeit zu PR 30, [PluginService A2 bis A4](../../architecture/specs/plugin-service.md). Anfangsstand über `user-extensions.list`, weitere Meldungen über `user-extensions.lifecycle`. Beim Anbieterwechsel zählt die Instanzkennung. Der Hauptteil und der Fensterteil zeigen ihre Aktivierung getrennt. Zur Prüfung gehören die beiden Reihenfolgen der Ordner, Tastaturfokus nach Wiederanmeldung, Widerruf bei offener Arbeit sowie Deutsch und Englisch. Vorgänger 48 bleibt erhalten.

01.01.2027 · 83 Renderer-Tests in zehn Dateien bestanden, darunter Instanzwechsel und Fokus im DOM. Im Electron-Lauf für Erweiterungen bestanden 11 von 12 Fällen sofort. `nutzer-erweiterung-beitraege` erwartete „an“, tatsächlich „an · Fenster startbereit“. Mit der genauen neuen Erwartung bestand der Nachlauf. Der Test prüft weiterhin Menü, Ribbon, Statuswort und Abschalten. Die manuelle Prüfung mit zwei echten Fenstern in beiden Reihenfolgen und CI stehen aus.

[PR 33](https://github.com/Luis85/Minimap-Fork/pull/33) bündelt die Umsetzung auf PR 30. [Abnahme und Zuständigkeiten](../../architecture/specs/plugin-service.md) nach E414 bis E417. Die Ticketabnahme bleibt separat.

01.01.2027 · PR 33, ergänzende Prüfung mit zwei echten Electron-Fenstern im Testprofil. A → B und B → A jeweils auf Deutsch und Englisch bestanden. In A gewann z, in B a. Beim Schalten mit der Leertaste wechselte der Anbieter in B zu z und zurück zu a, der Fokus blieb auf dem Schalter. In beiden Reihenfolgen gab es genau einen Gewinner pro Fenster. Der wiederholbare DOM-Test steht in [PluginLifecycle.test.ts](../../../tests/unit/renderer/src/components/settings/PluginLifecycle.test.ts).

Im Lauf mit den neuen Schaltaufträgen bestanden sieben der zwölf Electron-Fälle sofort. Viermal fehlte beim Öffnen nach zehn Sekunden „Beendet“, einmal wartete der Inbox-Turn noch. Die fünf Fälle bestanden im gezielten Nachlauf ohne Änderung ihrer Zeitlimits. Die erste CI meldete drei Überschreitungen der Dateilängen in `all.ts`, `user-extensions.ts` und `data-folder-operations.ts`. Daraufhin wurden Schaltaufträge und Suchbeiträge ausgelagert.
