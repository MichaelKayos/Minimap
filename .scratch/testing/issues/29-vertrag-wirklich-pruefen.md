---
stage: verify
---
# 29: Der Vertrag wird in Tests und E2E wirklich geprüft

**Früher:** `technik/171`

**What to build:** Der Vertrag wird in Tests und E2E wirklich geprüft.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 2.9, Größe M, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 5.4. **Was:** Ein `routeHarness` unter `tests/support/` auf dem echten Router mit `call(entry, input, sender)`, der bei einer Ausgabe außerhalb des Schemas wirft; die sechs selbstgebauten Router entfallen. `checkOutgoing` bekommt eine Art: wirft in Vitest, protokolliert im Entwicklungs-Build, ist im E2E-Build an, und eine protokollierte Abweichung lässt den E2E-Lauf scheitern. `FakeApi.answer(entry, fn)` prüft Antworten gegen das Schema. Eine Lint-Regel verbietet `vi.mock` für `app/api` (die Vitest-Konfiguration tauscht es schon).

## Abnahmekriterien

- [x] Probe: Eine Route gibt absichtlich ein falsches Feld zurück; Unit-Test und E2E scheitern. Probe verworfen, Ergebnis im Ticket.
- [x] `vi.mock` für `app/api`: von 38 auf 0.
- [x] Der Test, der „trotzdem senden“ festhält, beschreibt nur noch den ausgelieferten Build.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 2.
- 2026-12-10, umgesetzt (Branch `pol/technik-171`, Kriterien nicht abgehakt, Prüfung durch Review).
  - **Änderung:** `checkOutgoing` (`src/main/page/outgoing.ts`) hat eine Art je Build: `throw` in Vitest (`MODE === 'test'`), `log` im Entwicklungs-Build und im E2E-Build (`import.meta.env.MINIMAP_CHECK_OUTGOING`, gesetzt in `tests/e2e/build/electron.vite.config.ts` für beide E2E-Builds), `off` im ausgelieferten. Der Router prüft das Ergebnis nach dem `try` des Handlers, damit ein Wurf in Vitest nicht als `unexpected` markiert wird. Im E2E schreibt `tests/e2e/support/harness.mjs` jede Zeile `[main:error]` mit „passt nicht zum Vertrag“ in `MINIMAP_E2E_MISMATCHES`; `tests/e2e/run.mjs` lässt die Stufe scheitern und legt `<stufe>-contract-mismatches.log` unter `artifacts/e2e/run-*` ab. Neu: `routeHarness` (`tests/support/route-harness.ts`) mit `call`, `send`, `registered`, `log`, `messageFailed`; die selbstgebauten Router in `app`, `clipboard`, `setup`, `terminal`, `workflow` (zwei) und `coverage` entfallen. `FakeApi.answer(eintrag, fn)` läuft über den Fake-Transport und prüft gegen das Schema. ESLint-Regel `allowedCalls.fakeApiMock` verbietet `vi.mock`/`vi.doMock` für `app/api` in Tests der Oberfläche (`tests/lint/fake-api-ohne-mock.test.ts`). Doku: ADR 0014 (Nachtrag), `docs/architecture.md`, `docs/howto/anfrage-oder-ereignis.md`, `docs/electron-testing.md`, `src/shared/contract/CLAUDE.md`.
  - **Zahlen:** `vi.mock`/`vi.doMock` für `app/api`: vorher 39 Dateien (38 mit `vi.mock`, dazu `shortcut.test.ts` mit `vi.doMock`), nachher 0. Der echte Router fand sofort falsche Testdaten in `tests/unit/main/ipc/routes/workflow.test.ts`: `failed` mit `message` statt `reason`/`entry` (2 Stellen) und eine leere Vorlage als Eingabe von `saveTemplate` (4 Fälle); angepasst. `deleting.test.ts` und `environment.test.ts` antworten jetzt mit `answer`.
  - **„Trotzdem senden“:** Der Router-Test prüft jetzt, dass Vitest wirft (ohne Markierung, ohne Protokoll), `publish.test.ts` ebenso; „geht ungeprüft hinaus“ beschreibt nur noch den ausgelieferten Build (`tests/unit/main/page/outgoing.test.ts`, Art `off`).
  - **Probe:** `statusOf` in `src/main/ipc/routes/setup.ts` gab `angeboten` statt `offered` zurück. Unit: `tests/unit/main/ipc/routes/setup.test.ts` 7 von 7 Fällen gescheitert („Ergebnis setup.status passt nicht zum Vertrag: offered: erwartet "offered"“, auch für das Ereignis `setup.status-changed`). E2E: `MINIMAP_E2E_GREP='startet nach dem Einrichten die Einrichtungs-Session' npm run test:e2e -- --stage=fake` — der Fall selbst bestand, die Stufe scheiterte mit Exit 1 und beiden Abweichungen. Probe verworfen; derselbe Lauf danach: bestanden, Exit 0.
  - **Geprüft:** `npm run typecheck`, `npm run lint`, `npm run check:fast` (287 Dateien, 2945 Tests), `npx vitest run --project node tests/unit/main` (vor der Umstellung der Routentests), `--project lint` für `fake-api-ohne-mock`, `luecken-der-regeln`, `zustand-auf-modulebene`, `npm run quality:change -- --base feature/fundament` ohne Befund.
  - **Nicht geprüft:** `npm run check`, die volle E2E-Suite und die Stufe `real` (dort könnten weitere Abweichungen auftauchen, die jetzt die Stufe scheitern lassen); der Entwicklungs-Build von Hand. Die Erkennung im E2E hängt am Text „passt nicht zum Vertrag“ aus `outgoingProblem` in der Konsole des Hauptprozesses. Rund 200 Stellen mit `mockResolvedValue` an der Fake-API umgehen die Prüfung weiter; umgestellt sind nur die Dateien mit `vi.mock`.
- 2026-12-10, Abschluss Welle 2: `npm run check` grün (501 Testdateien, 5553 Tests), `npm run test:e2e` grün (alle vier Stufen), Standards- und Spec-Review durch. Offen: Rund 200 `mockResolvedValue` umgehen die Schema-Prüfung weiter; die E2E-Erkennung hängt am deutschen Text der Protokollzeile.
