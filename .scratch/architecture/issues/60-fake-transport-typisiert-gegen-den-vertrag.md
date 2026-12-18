---
stage: verify
---

# 60: Fake-Transport: typisiert und geprüft gegen den Vertrag

**Früher:** `technik/117`

**What to build:** `tests/support/fake-transport.ts` hält Handler als `Map<string, (input: unknown) => unknown>`: Ein unbekannter Kanal ergibt `undefined`, Eingaben werden nicht geprüft. Er ist der Platzhalter für ein zweites Backend und ist dem Vertrag schon einmal davongelaufen. Er nimmt künftig Vertragseinträge statt Kanalnamen.

**Type:** task

**Blocked by:** infrastructure/13

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.6. Plan: [Fundament](../specs/fundament.md), Welle 2.

## Entwurf

- Helfer `answer(entry, fn)` und `emit(entry, value)` mit den Typen aus dem Eintrag; `tests/web/sample-data.ts:106-129` nutzt sie statt roher Kanalnamen.
- Ein Kanal, den der Vertrag nicht kennt, wirft. Eingaben werden mit `entry.input` geprüft und so abgewiesen wie im Router.
- `structuredClone` in beide Richtungen, damit Tests keine Objektidentität über die Grenze tragen.
- Sobald Ausgaben und Ereignisse Schemas haben (eigenes Ticket), prüft der Fake auch sie.
- `tests/unit/fake-api.ts` baut darauf auf; die drei Ereignisse außerhalb von `contract` (`fake-api.ts:99-107`) entfallen mit dem Aufräumen des Vertrags.

## Abnahmekriterien

- [x] Typfehler bei `answer(contract.app.claudeStatus, () => ({ ok: true }))` (Typtest).
- [x] Test: Ein unbekannter Kanal wirft; eine ungültige Eingabe wird abgewiesen.
- [x] `tests/web/sample-data.ts` enthält keinen Kanalnamen als Text.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.6.
- 2026-12-09, umgesetzt (Linux). `npm run check` und `npm run quality:change -- --base feature/fundament` grün (`fallow audit`: keine Befunde in 8 geänderten Dateien). Nicht gelaufen: `npm run test:web` (Playwright, braucht Browser; `tests/web/sample-data.ts` ist aber mit `vue-tsc` gegen die neuen Typen geprüft) und E2E.
- Abweichungen vom Entwurf:
  - `answer`/`emit` stehen am Rückgabewert von `createFakeTransport` (`fake.answer(entry, fn)`, `fake.emit(entry, wert)`); `handlers` und der Kanal-Text-`emit` entfallen. Für Aufrufer, die nur einen Kanalnamen haben (die Konformitätssuite aus 116, `tests/unit/fake-api.ts`), gibt es `answerChannel` und `emitChannel`; beide werfen bei unbekanntem Kanal.
  - Die Suite aus 116 benutzt Kanäle, die nicht im Vertrag stehen (`t.ask` usw.). Der Fake bekommt deshalb die Option `entries` für zusätzliche Einträge; `transport.test.ts` übergibt die Einträge der Suite (`area` ist dafür exportiert). Sie läuft synchron und mit `asyncListen` weiter grün.
  - Die drei Ereignisse außerhalb von `contract` (`terminalData`, `terminalReadScreen`, `leaveRequested`) kennt der Fake fest, weil `createApi` sie anmeldet; sie entfallen dort mit dem Aufräumen des Vertrags. `fake-api.ts` bleibt sonst unverändert (nur `emitChannel`).
  - Ein bekannter Kanal ohne Handler liefert weiter `undefined` (die Fake-API verlässt sich darauf); nur ein Kanal ohne Eintrag wirft. `on` auf einen unbekannten Kanal wirft ebenfalls. `send` mit ungültiger Eingabe wirft synchron (der Router würde sie nur protokollieren), damit ein Test den Fehler sieht; `invoke` lehnt mit dem markierten Fehler ab.
  - Ausgaben und Ereignisse prüft der Fake noch nicht (kein Schema, eigenes Ticket); sie werden nur geklont.
  - `tests/web/sample-data.ts`: `workflow.existing` lieferte `[]`, der Vertrag verlangt `Record<string, boolean>`; jetzt `{}`. Der Typ hat den Fehler aufgedeckt.
  - Typtest als `@ts-expect-error` in `tests/unit/support/fake-transport.test.ts` (wird von `npm run typecheck` geprüft). Der Handler-Typ ist eine bedingte Form (`Handler<E>`), weil Überladungen in `tsconfig.web.json` Literale (`'ok'`) zu `string` erweiterten.
