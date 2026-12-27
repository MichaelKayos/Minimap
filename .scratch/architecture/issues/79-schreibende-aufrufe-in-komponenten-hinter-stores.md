---
stage: verify
---
# 79: Schreibende Aufrufe in Komponenten hinter Stores

**Früher:** `technik/146`

**What to build:** Die Lint-Regel aus `77` führt acht Einträge des Vertrags als vorläufige Ausnahmen (`componentApiTemporary` in `eslint.config.js`): Komponenten rufen sie noch direkt und ändern damit Daten am Backend. Sie gehen hinter Stores, die Ausnahmen werden gestrichen.

**Type:** task

**Status:** ready-for-agent

Bezug: [138](77-aenderungen-nur-ueber-stores.md), Abschnitt "Nacharbeit". Plan: [Fundament](../specs/fundament.md), Welle 4.

## Entwurf

- Die Stellen: `preview.save` (`FilePreview.vue:86`), `canvas.save` (`canvas/CanvasView.vue:114`), `setup.run` (`setup/SetupDialog.vue:138`), `setup.markOffered` und `setup.dismissHint` (`setup/ProjectSetup.vue:40,45`), `environments.forget` und `environments.restore` (`StartPage.vue:146,163`), `newSession.resetChoices` (`NewSessionDialog.vue:134`).
- Wie bei `77`: Die Store-Methode reicht Argumente und Antwort unverändert durch; Deutung und Fehlertexte bleiben in der Komponente. Vorhandene Stores nutzen, wo der Bereich einen hat (`stores/new-session.ts`, `stores/workflow.ts` als Vorbild); für Einrichtung und Umgebungen neue Stores nur, wenn kein passender da ist.
- `componentApiTemporary` in `eslint.config.js` und `temporary` in `tests/lint/komponenten-ohne-schreiben.test.ts` verlieren je einen Eintrag; am Ende ist `componentApiTemporary` weg.
- Komponententests, die `api.…` dieser Einträge mocken, mocken danach den Store oder weiter `api` (der Store ruft es).

## Abnahmekriterien

- [x] Keiner der acht Aufrufe steht noch in `src/renderer/src/components/**`; sie gehen über Stores.
- [x] `componentApiTemporary` und `temporary` im Lint-Test sind gestrichen, `npx eslint` meldet nichts.
- [x] Verhalten unverändert: die berührten Komponententests laufen ohne inhaltliche Änderung.
- [x] `npm run check` grün.
- [x] Probe: Ein ändernder Aufruf in einer Komponente, auch über ein Composable, scheitert am Lint (`tests/lint/komponenten-ohne-schreiben.test.ts`).

## Comments

- 2026-12-09, angelegt aus der Nacharbeit zu `77` (Review, Kriterium 2).
- 2026-12-10, Plan Politur, Welle 4, Paket 4.9 (Größe S, Modell `sonnet`, blockiert von [oberflaechen-architektur/11](../../oberflaechen-architektur/issues/11-workflow-store-teilen.md)): Die acht Einträge in `componentApiTemporary` (`preview.save`, `canvas.save`, `setup.run`, `setup.markOffered`, `setup.dismissHint`, `environments.forget`, `environments.restore`, `newSession.resetChoices`) gehen hinter Stores, danach wird die Liste gelöscht. Komponenten rufen nur Einträge mit `reads: true` (entschieden am 10. Dezember 2026, keine zweite Liste). Zusätzliche Kriterien aus dem Plan: `componentApiTemporary` ist leer und gelöscht; Probe: Ein ändernder Aufruf in einer Komponente, auch über ein Composable, scheitert am Lint (`tests/lint/komponenten-ohne-schreiben.test.ts`).
- 2026-12-10, umgesetzt (Paket 4.9, Branch `pol/technik-146`). Stand vorher: Keiner der acht Aufrufe war schon umgezogen (`oberflaechen-architektur/11` und `stores/settings.ts` ändern daran nichts); alle acht standen in Komponenten. Änderung: `preview.save` und `canvas.save` über `useEditingStore` (`savePreview`, `saveCanvas`); `environments.forget`/`restore` über `useEnvironmentStore`; `newSession.resetChoices` über `useNewSessionStore` (`resetChoices`); für `setup.run`, `markOffered`, `dismissHint` gab es keinen passenden Store, darum neu `stores/setup.ts` (`useSetupStore`, nur Durchreichen, ein Store für den Bereich `setup`). Die Store-Methoden reichen Argumente und Antwort unverändert durch; Deutung und Fehlertexte bleiben in den Komponenten. `componentApiTemporary` und `temporary` im Lint-Test sind gelöscht, die Regel erlaubt nur Einträge mit `reads: true`. Neue Probe im Lint-Test: Ein ändernder Aufruf im Rückruf, den eine Komponente einer Fabrik oder einem Composable übergibt (`createCanvasDocument({ save: … api.canvas.save … })`, `useThing(() => api.setup.run())`), wird gemeldet.
  - Zahlen: `componentApiTemporary` 8 Einträge in 5 Bereichen vorher, 0 nachher; schreibende `api.*`-Aufrufe in `components/**` für die acht Einträge 8 vorher, 0 nachher.
  - Geprüft: `npm run typecheck`, `npx eslint` (Config, `stores/`, `components/`), `tests/lint/komponenten-ohne-schreiben.test.ts` (7 grün), die elf berührten Komponententests (157 grün, unverändert, auch Erwartungen: Sie prüfen weiter `api.…` über die Fake-API), `quality:change --base feature/fundament` ohne neues Finding. Nicht geprüft: `npm run check` (laut Regeln des Pakets nicht gelaufen), E2E.
  - Kriterien (nicht abgehakt): 1 erfüllt (Grep über `src/renderer/src/components` ohne Treffer); 2 erfüllt (Liste gelöscht, ESLint ohne Meldung); 3 erfüllt (Tests ohne Änderung); 4 offen (`check` steht aus); 5 erfüllt (Probe im Lint-Test).
- 2026-12-10, Ende Welle 4: `npm run check` grün (534 Testdateien, 6010 Tests), `test:e2e` grün, `quality:change` gegen PR 20 ohne neuen Befund, Standards- und Spec-Review durch, CI auf PR 20 grün (`49afee36`, Windows und macOS). Kriterium 5 nur teilweise: Die Regel `componentApi` gilt nur unter `components/**`; ein Composable, das selbst einen nicht lesenden Eintrag ruft, fällt nicht auf (etwa `composables/use-view-history.ts` mit `api.terminal.showElsewhere`). Bleibt in der Spalte; offen für das Gespräch nach Welle 5.
- 2026-12-10, Entscheidung im Gespräch nach Welle 5: Die Schreibregel gilt auch für Composables. Das Ticket bleibt in seiner Spalte; Kriterium 5 verlangt das schon. Die bekannten Stellen werden umgestellt (`use-view-history.ts` und `showElsewhere`; heute ruft `composables/use-view-history.ts:88` `api.terminal.showElsewhere` selbst), und die Lint-Regel (`componentApi` in `eslint.config.js`) deckt `composables/**` ab. Im Plan Politur als Paket 6.16 (Welle 6).
- 2026-12-10, Paket 6.16 (Branch `pol/technik-146`): Die Regel `componentApi` in `eslint.config.js` gilt jetzt auch für `src/renderer/src/composables/**` (Meldung: "Eine Komponente und ein Composable ändern nichts am Backend"). Umgebaut wurde die einzige Stelle, die die erweiterte Regel meldet: `composables/use-view-history.ts` (`api.terminal.showElsewhere` in `shownElsewhere`) ruft jetzt `terminals.showElsewhere`, eine neue durchreichende Methode in `stores/terminals.ts` (Antwort unverändert; `leaveToOtherWindow` und `open` im Store rufen weiter `api` direkt). Lesende Aufrufe (`api.app.missingFiles`, `api.app.language`, `api.host.id`, `onLanguageChanged`) bleiben erlaubt. Verhalten unverändert. Lint-Test `tests/lint/komponenten-ohne-schreiben.test.ts`: neuer Fall im Composable (`api.terminal.showElsewhere` wird gemeldet, `api.app.missingFiles` geht durch), Titel des Store-Falls ergänzt, Meldungs-Regex von "ändert nichts" auf "nichts am Backend" gelockert. Geprüft: Lint-Test (8 grün), `npx eslint` Composables/Store/Config ohne Fehler, `npm run typecheck`, Projekt `dom` für `tests/unit/renderer/src/composables` und `stores/terminals` (250 grün, unverändert). `max-lines`-Warnungen: `stores/terminals.ts` lag schon darüber (vorher 447, jetzt 449 Codezeilen laut ESLint: +2 Zeilen für die Durchreiche), keine neue Datei darüber. Kriterium 5 erfüllt (nicht abgehakt); `npm run check` und E2E nicht gelaufen.
- 2026-12-10, Abschluss Welle 6 (Koordinator): `npm run check` grün auf `a0e3dbe7` (6305 Tests bestanden, 3 erwartet gescheitert: die Windows-Lücken aus terminal/55, 19 übersprungen); `npm run test:e2e` grün auf `f4d0306e` (Stufe fake 143 bestanden, 7 übersprungen; Stufe real 3 bestanden, 1 übersprungen); `quality:change` gegen PR 20 ohne neuen Befund; Standards- und Spec-Review durch, Befunde behoben (`pol/review-6`); CI auf PR 20 grün (Stand `7d9a0ed8`, [Prüfungen](https://github.com/MichaelKayos/Minimap/actions/runs/48577649182), [Electron E2E](https://github.com/MichaelKayos/Minimap/actions/runs/48577648797), Windows und macOS). Kriterium 5 belegt durch Paket 6.16 (Regel `componentApi` auch unter `composables/**`, Lint-Test `komponenten-ohne-schreiben.test.ts`). Alle Kriterien abgehakt, in die Prüfspalte.
