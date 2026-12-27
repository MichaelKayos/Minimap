---
stage: verify
---
# 66: Ausgaben und Ereignisse als Schemas; ADR 0002 neu fassen

**Früher:** `technik/125`

**What to build:** Der Vertrag prüft Eingaben mit valibot; Ausgaben (58) und Ereignisse (43) sind nur Phantom-Typen. ADR 0002 begründet das damit, dass beide Seiten aus demselben Build kommen. Mit einem Backend in Rust gilt das nicht mehr, und die größere Hälfte des Vertrags ließe sich weder exportieren noch in Tests prüfen.

**Type:** task

**Blocked by:** 60

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.4. Plan: [Fundament](../specs/fundament.md), Welle 3.

## Entwurf

- `src/shared/contract/define.ts`: `request(channel, { in, out })` und `event(channel, value)` nehmen Schemas; die Typen kommen aus `v.InferOutput`. `type<T>()` entfällt am Ende.
- Geprüft wird nicht im Auslieferungsweg des Hauptprozesses (ADR 0002 bleibt darin gültig: Die Oberfläche vertraut dem Hauptprozess), sondern im Fake-Transport, in den Tests der Routen und im Entwicklungs-Build.
- Bereich für Bereich umstellen (`app`, `environments`, `sessions`, `newSession`, `terminal`, `explorer`, `preview`, `canvas`, `search`, `clipboard`, `go`, `git`, `workflow`, `setup`); je Bereich ein Commit.
- Ein Skript schreibt aus dem Vertrag ein Manifest als JSON Schema (`@valibot/to-json-schema` als devDependency, exakt gepinnt), nur als Prüfung, dass es geht; kein Codegen.
- `docs/adr/0002-…` bekommt einen Nachfolger: was geprüft wird, wo und warum. `v.strictObject` überall oder nirgends; im ADR entscheiden (heute nur `app.ts:11,35,87`).
- `v.instance(Uint8Array)` in `workflow.ts:84` bleibt bis `48`.

## Abnahmekriterien

- [x] Kein `type<…>()` mehr in `src/shared/contract/`.
- [x] Der Fake-Transport weist eine Ausgabe oder ein Ereignis ab, die nicht zum Schema passen (Test).
- [x] Das Manifest entsteht für alle 131 Einträge.
- [x] Der neue ADR ist geschrieben, ADR 0002 verweist darauf.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.4.
- 2026-12-09, umgesetzt (fund/technik-125). Abweichungen und Grenzen:
  - **Ein Commit statt einem je Bereich:** Vorgabe der Koordination für diese Welle. Alle 14 Bereiche sind umgestellt, dazu die drei Ereignisse außerhalb von `contract` (`terminalData`, `terminalReadScreen`, `leaveRequested`) und die neuen Einträge aus den Epics und user-interface/07 (`workflow.backlogCollapsed`, `setBacklogCollapsed`, `app.sidebarTabs`, `setSidebarTab`).
  - **137 statt 131 Einträge:** Seit dem Review kamen fünf Anfragen und ein Ereignis dazu (`newSession.terminalExit` aus 69, beim Rebase übernommen; 63 Anfragen, 30 Nachrichten, 44 Ereignisse). Das Manifest entsteht für alle 137; der Test `tests/unit/main/ipc/contract-manifest.test.ts` zählt sie. Das Kriterium ist darum angehakt.
  - **Typen bleiben in `src/shared`:** `Session`, `WorkflowSnapshot` usw. stehen weiter als Interfaces dort. Die Schemas entstehen mit `schemaOf<T>()(…)` (`define.ts`), das beim Übersetzen prüft, dass Schema und Typ genau gleich sind (auch optionale Felder, `exactOptional` gegen `optional`). Die Typen der Einträge kommen aus `v.InferOutput`.
  - **„Skript“ für das Manifest** ist ein Baustein (`tests/support/contract-manifest.ts`) und ein Vitest-Test, der es baut und mit `MINIMAP_MANIFEST=<datei>` schreibt: Ein Skript unter `scripts/*.mjs` kann den Vertrag in TypeScript ohne Build nicht laden. `@valibot/to-json-schema` 1.8.1, exakt gepinnt, als devDependency.
  - **Entwicklungs-Build:** `src/main/ipc/outgoing.ts` prüft unter `import.meta.env.DEV` Ergebnisse im Router und Ereignisse in `publish` und protokolliert, was nicht passt; geschickt wird trotzdem. Im ausgelieferten Build ist das `false`. Nicht im laufenden Entwicklungs-Build ausprobiert (keine gestartete App), nur in Vitest (dort ist `DEV` wahr).
  - **Tests der Routen:** Nur die, die den echten Router oder `publish` nutzen, sehen den Befund; die meisten Routentests haben einen eigenen Router und prüfen Ergebnisse nicht. Testdaten in `routes/workflow.test.ts` und `workflow/watch.test.ts` sind nun vollständig.
  - **Fake-Transport:** Eine Anfrage ohne Handler gibt weiter ungeprüft `undefined` zurück; geprüft wird jedes beantwortete Ergebnis und jedes Ereignis.
  - **`v.strictObject` nirgends** (ADR 0014): die fünf Stellen sind `v.object`. Der Test zu app-rahmen/28 prüft jetzt, dass ein weiteres Feld nicht beim Handler ankommt, statt dass die Eingabe abgewiesen wird.
  - Bytes in Ergebnissen (`values.ts`, `bytes`) am Typ-Kennzeichen statt mit `instanceof`: `structuredClone` in happy-dom liefert ein `Uint8Array` aus einem anderen Realm. `v.instance(Uint8Array)` in der Eingabe von `createTicket` bleibt bis 48.
  - Neuer Eintrag in der Ausnahmeliste von `tests/lint/feste-texte.test.ts` für die Diagnose „passt nicht zum Vertrag“ (nie in der Oberfläche).
  - Geprüft unter Linux: `VITEST_MAX_WORKERS=1 npm run check` grün (Exit 0), `npm run test:web` grün (10 Tests), `npm run quality:change -- --base feature/fundament`: „No issues in 37 changed files“, keine neuen Befunde (Stand nach dem Rebase auf feature/fundament 5d412c6e). E2E nicht gelaufen (läuft nach dem Merge); Windows und macOS nicht geprüft.
- 2026-12-09, Review: zurück in den Bau. `workflow.setBacklogCollapsed` (`src/shared/contract/workflow.ts:354`) nutzt weiter `v.strictObject`, schon im Commit 57c4cb33 selbst. ADR 0014 entscheidet „`v.strictObject` nirgends“ und nennt diese Stelle ausdrücklich als umgestellt; Entscheidung und Code passen also nicht zusammen. Zu tun: dort `v.object`, und ein Test wie der zu app-rahmen/28, dass ein weiteres Feld nicht beim Handler ankommt. Übrige Kriterien nachgeprüft und erfüllt: kein `type<…>()` in `src/shared/contract/`; Fake-Transport weist falsches Ergebnis und Ereignis ab (`tests/unit/support/fake-transport.test.ts`); Manifest für alle 137 Einträge (`contract-manifest.test.ts`, die Abweichung von 131 ist begründet); `@valibot/to-json-schema` 1.8.1 exakt gepinnt als devDependency, wie im Entwurf vorgesehen; ADR 0002 verweist auf 0014. Gezielte Tests grün (21 Dateien, 113 Tests), `npm run check:full` der Welle bei 4ebcace3 mit Exit 0.
- 2026-12-09, Nacharbeit nach dem Review: `workflow.setBacklogCollapsed` (`src/shared/contract/workflow.ts`) nimmt die Eingabe jetzt mit `v.object` statt `v.strictObject`, wie ADR 0014 entscheidet; `grep -rn strictObject src` findet nichts mehr. Neuer Test `tests/unit/shared/contract/workflow.test.ts` (wie der zu app-rahmen/28): Ein weiteres Feld kommt nicht beim Handler an. Geprüft unter Linux nach dem Rebase auf feature/fundament (019fe5cc): `VITEST_MAX_WORKERS=1 npm run check` grün (Exit 0; zwei frühere Läufe wurden wegen Speichermangel auf der Maschine abgebrochen bzw. ein Lint-Test lief dabei in die Zeitgrenze, nicht wegen der Änderung), `npm run quality:change -- --base feature/fundament`: „No issues in 3 changed files“. Kriterium zum ADR wieder angehakt.
- 2026-12-09, Review (zweite Runde, 64f3a1fc): resolved. `workflow.setBacklogCollapsed` nutzt `v.object`; `grep -rn strictObject src` ist leer, passend zu ADR 0014. Der neue Test `tests/unit/shared/contract/workflow.test.ts` zeigt, dass ein weiteres Feld (`window`) nach dem Parsen fehlt, gleich aufgebaut wie der zu app-rahmen/28 in `tests/unit/shared/contract/app.test.ts`. Gezielt geprüft: `tests/unit/shared/contract/` (16 Dateien, 69 Tests), `fake-transport.test.ts` und `contract-manifest.test.ts` grün; eslint auf den geänderten Dateien, `tsc -p tsconfig.node.json` und `vue-tsc -p tsconfig.web.json` ohne Befund. Keine geschwächten Tests, keine neuen Ausnahmen. Übrige Kriterien wie in der ersten Runde nachgeprüft.
