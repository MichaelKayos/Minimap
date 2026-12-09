---
stage: build
---

# 138: Änderungen am Backend nur über Stores

**What to build:** Stores rufen `api.…` an 67 Stellen, Komponenten an 79 (30 von 185 Dateien). Stoppen, Fortsetzen und Umbenennen gehen über einen Store, Archivieren nicht; drei Dialoge des Boards schreiben direkt. Es gibt keine Regel.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 7. Plan: [Fundament](../specs/fundament.md), Welle 4.

## Entwurf

- Regel: Eine Komponente ruft `api` nur zum Lesen für sich selbst und für Fensterdinge (Menü zeigen, Fokus); alles, was Daten ändert, geht über einen Store.
- Ausreißer: `SessionTree.vue:544` (`sessions.archive`), `workflow/NewTicketDialog.vue:112`, `NewFeatureDialog.vue:106`, `EditFeatureDialog.vue:73`.
- `api.app.environment()` wird dreimal geholt (`App.vue:39`, `NewSessionDialog.vue:89`, `WorkflowConfigDialog.vue:53`): einmal, in einem Store.
- Lint: In `src/renderer/src/components/**` sind die ändernden Einträge des Vertrags verboten. Die Liste kommt aus dem Vertrag (alle Anfragen und Nachrichten außer einer kurzen Erlaubnisliste), damit sie nicht von Hand gepflegt wird.

## Abnahmekriterien

- [x] Die vier Ausreißer gehen über einen Store.
- [ ] Die Lint-Regel meldet einen ändernden `api`-Aufruf in einer Komponente (Test).
- [x] Die Zahlen vorher und nachher stehen unter `## Comments`.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 7.
- 2026-12-09, umgesetzt. `VITEST_MAX_WORKERS=1 npm run check` grün (Abhängigkeiten, Typen, Lint, Unit-Tests, Qualität; fallow meldet hier nur). `npm run quality:change -- --base feature/fundament`: "No introduced issues in 14 changed files". E2E nicht gelaufen (macht der Koordinator je Welle); nichts für Windows oder macOS geprüft.
- Umbau: `sessions.archive` und `sessions.rename` (`RenameDialog.vue` schrieb ebenfalls direkt, im Entwurf nicht genannt; die Lint-Regel hat es gefunden) gehen über `stores/sessions.ts`; Ticket, Feature anlegen und Feature bearbeiten über `stores/workflow.ts` (`writeTicket`, `writeFeature`, `saveFeature`; `editFeature(id)` gab es dort schon). `api.app.environment()` holt jetzt nur noch der neue Store `stores/environment.ts` (`load()` fragt einmal und teilt die Antwort); `App.vue`, `NewSessionDialog.vue` und `WorkflowConfigDialog.vue` nutzen ihn. Die Store-Methoden reichen die Antwort unverändert durch: Deutung und Fehlertexte bleiben im Dialog.
- Zahlen (Zeilen mit `api`, ohne Import und Kommentare, `src/renderer/src/`): Stores 76 vorher, 87 nachher; Komponenten 96 vorher, 89 nachher; Dateien mit `api` in Komponenten 30 vorher, 25 nachher. Der Bezug im Review (67 und 79) zählte anders; die Richtung gilt, die Zahlen hier sind mit derselben Zählung vor und nach gemessen (ohne `api.host` etc. auszunehmen). Die vier genannten Ausreißer plus `RenameDialog.vue` rufen `api` nicht mehr.
- Lint-Regel: `eslint.config.js` (`componentApiSyntax`, Block für `src/renderer/src/components/**`) verbietet `api.<Bereich>.<Name>` in Komponenten (`no-restricted-syntax`), außer Ereignissen (`on…`), `api.host`, den Bereichen für Fenster und eigene Fläche (`app`, `terminal`, `newSession`, `clipboard`, `search`, `environments`, `preview`, `canvas`, `setup`) und vier Lesezugriffen (`sessions.overviews`, `sessions.history`, `workflow.checkRoot`, `workflow.existing`). Test: `tests/lint/komponenten-ohne-schreiben.test.ts` prüft jeden Eintrag des Vertrags (Anfragen und Nachrichten) gegen die Erlaubnisliste, also auch neue.
- Abweichung vom Entwurf: Die Liste ist keine "kurze Erlaubnisliste" einzelner Einträge, sondern Bereiche plus vier Einträge. Grund: Komponenten rufen heute auch ändernde Einträge wie `preview.save`, `canvas.save`, `setup.run`, `setup.markOffered`, `setup.dismissHint` und `environments.forget` direkt; sie hinter Stores zu legen liegt außerhalb dieses Tickets, und Einträge in `eslint-suppressions.json` sind ausgeschlossen. Sie sind offen und durch die Bereichserlaubnis nicht gemeldet. Vorschlag: eigenes Ticket, danach die Bereiche `preview`, `canvas`, `setup`, `environments` aus der Erlaubnis nehmen und einzelne Lesezugriffe nennen. Die Regel greift nur auf die Schreibweise `api.<Bereich>.<Name>` (auch über Zeilenumbruch); ein Alias (`const a = api`) oder eine Destrukturierung geht durch.
- Zu technik/136: Die Aufteilung von `stores/terminals.ts` ändert nichts an diesem Ticket; die Stellen liegen in `sessions.ts`, `workflow.ts` und den Komponenten, nicht in den neuen Stores. Neuer Store `environment.ts` statt in `startup.ts`, weil `startup` die Prüfung von Claude Code hält.
- 2026-12-09, Review: Zurück in den Bau. Geprüft und in Ordnung: Die vier Ausreißer und `RenameDialog.vue` gehen über `stores/sessions.ts` und `stores/workflow.ts`, die Methoden reichen Argumente und Antwort unverändert durch, Fehlerbehandlung bleibt im Dialog (kein Verhaltenswechsel). `api.app.environment()` steht nur noch in `stores/environment.ts`. Mutation: ein `api.workflow.createTicket`/`api.sessions.archive` in `NewTicketDialog.vue` meldet `npx eslint` zweimal; ohne `componentApiSyntax` fallen zwei der vier Fälle in `tests/lint/komponenten-ohne-schreiben.test.ts`. Berührte Store- und Komponententests grün (85 Dateien, 852 Tests); `npm run check` und E2E am Wellenende 5b1443a grün (Koordinator). Keine neuen eslint-disable, fallow-ignore oder Einträge in `eslint-suppressions.json`.
  Offen, Kriterium 2: Die Erlaubnis gilt für ganze Bereiche (`app`, `terminal`, `newSession`, `clipboard`, `search`, `environments`, `preview`, `canvas`, `setup`). Damit meldet die Regel ändernde Einträge dieser Bereiche nicht, heute nicht und auch keinen künftigen (ein neues `preview.delete` oder `setup.reset` ginge unbemerkt durch). Der Entwurf verlangt die Liste aus dem Vertrag mit einer kurzen Erlaubnisliste einzelner Einträge, nicht Bereiche. Außerdem ist die Liste der offenen Schreibstellen unvollständig: Neben `preview.save`, `canvas.save`, `setup.run`, `setup.markOffered`, `setup.dismissHint`, `environments.forget` schreiben auch `newSession.resetChoices` (`NewSessionDialog.vue:134`) und `environments.restore` (`StartPage.vue:163`); `newSession.start`, `app.setSidebar*` sind ebenfalls ändernd und durch die Bereiche frei. Ein Folgeticket gibt es nicht, nur einen Vorschlag hier.
  Gebraucht: (1) Erlaubnis je Eintrag statt je Bereich: Lesen und Fensterdinge einzeln nennen (z. B. `app.openExternal`, `app.showMenu`, `terminal.write`, `clipboard.writeText`, `search.start`, `preview.openFile`, `environments.open` …). (2) Die heute noch in Komponenten stehenden ändernden Aufrufe als ausdrücklich benannte, vorläufige Ausnahmen führen, mit Verweis auf (3) ein angelegtes Folgeticket unter `.scratch/technik/`, das sie hinter Stores legt und die Ausnahmen streicht. Der Test prüft dann jeden Vertragseintrag gegen diese Einzelliste. Nebenbei: `stores/environment.ts` hat keinen eigenen Test (einmal fragen, nach Fehler neu fragen); kein Kriterium, aber billig.
