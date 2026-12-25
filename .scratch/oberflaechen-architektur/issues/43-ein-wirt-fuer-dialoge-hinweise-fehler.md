# 43: Ein Wirt des Rahmens für Dialoge, Hinweise und Fehler

**What to build:** Der Rahmen hält genau einen Wirt für Dialoge, Hinweise und Fehler, und `stores/notices.ts` kennt keine fachlichen Arten mehr.

**Type:** task

**Blocked by:** 39

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 4 · Entscheidungen 27, 42, 63

**Anforderungen:** A21, A22

Die Herausgabe von Diensten und Komponenten über `@minimap/extension-api` gehört in den Plan der Komponenten-Bibliothek (Entscheidung 63) und ist nicht Teil dieses Tickets.

**Geteilte Dateien:** `stores/notices.ts`, `stores/dialogs.ts`, `components/dialogs/EnvironmentDialogs.vue`, `EnvironmentQuestions.vue`, `components/frame/OperationStack.vue`.

## Abnahmekriterien

- [ ] Die beiden Sammelwirte in `components/dialogs/` ersetzt ein Wirt des Rahmens für den Behälter `dialogs`; `EnvironmentView.vue` importiert keinen Dialog eines Bereichs.
  - Prüfung: standard · Importe des Wirts in Bereiche: 0 · manual
- [ ] `stores/notices.ts` kennt keine fachlichen Arten (`window`, `stop`, `ticket`, `board`, `link-failed`) und importiert keinen Bereich; jeder Hinweis erscheint weiter an seinem Ort mit derselben Ansage.
  - Prüfung: standard · Bestehende Tests der Hinweise grün · test
- [ ] Eine Kern-Erweiterung meldet eine neue Art von Hinweis über ihre Daten an, ohne `stores/notices.ts` zu ändern.
  - Prüfung: standard · Unit-Test mit der Probe-Erweiterung · test
- [ ] Gegenüber `main` ist keine `expect(`-Zeile und keine Eingabe eines Falls in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen.
  - Prüfung: standard · `git diff main -- tests` zeigt keine entfernte oder geänderte `expect(`-Zeile oder Eingabe · manual

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-25, aus Ticket 13: Der Hinweis „wird beendet“ trägt sein Wort selbst; damit fällt `OperationStack.vue` → `sessions/status` ([Importe ohne klare Stufe](../research/importe-ohne-stufe.md)).
- 2026-12-25, Person: Der Weg aus Ticket 13 ist angenommen (Entscheidung 90).
