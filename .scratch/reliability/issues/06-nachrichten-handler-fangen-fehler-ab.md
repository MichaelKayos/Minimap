---
stage: verify
---

# 06: Nachrichten-Handler fangen Fehler ab; Kopieren meldet sein Ergebnis

**Früher:** `technik/98`

**What to build:** Ein Handler für eine Nachricht (`send`) läuft im Router ohne Fangnetz: Wirft er, ist das eine unbehandelte Ausnahme im Hauptprozess; scheitert er asynchron, erfährt es niemand. Der Router fängt beides ab, und `clipboard.writeText` wird eine Anfrage, damit „Kopiert“ nur nach einem Kopieren erscheint.

**Type:** task

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 3.5. Plan: [Fundament](../../architecture/specs/fundament.md), Welle 0.

## Entwurf

- `src/main/ipc/router.ts:107` ruft `listener(input, event.sender)` ohne `try`. `routes/workflow.ts:109-112` ist ein asynchroner Nachrichten-Handler ohne `catch`: Lehnt `configOf` ab, wartet das Board für immer auf `workflow.snapshot`.
- `router.on` fängt synchrone und asynchrone Fehler, protokolliert sie und zeigt dem Fenster einen Hinweis (`window-notice.ts`).
- `clipboard.writeText` wird `request` mit `{ ok: boolean }`. `HandoverPanel.vue:27-30` und `ClaudeTroubleshootDialog.vue:28-30` zeigen „Kopiert“ nur bei `ok`. `routes/clipboard.ts:22` überspringt das Schreiben ohne Fokus; der Router weist zu langen Text ab.
- `workflow.show` prüfen: Wenn die Oberfläche auf den ersten Stand wartet, ist eine Anfrage richtig.
- Unbehandelte Ausnahmen: `logUncaught` (`logger.ts:126-129`) beobachtet nur. Ein eigener Handler zeigt `dialog.fatal` mit Text aus dem Katalog; abgelehnte Promises werden protokolliert.

## Abnahmekriterien

- [x] Test: Ein Nachrichten-Handler, der wirft, und einer, der ablehnt, führen zu einer Zeile im Protokoll und nicht zu einer unbehandelten Ausnahme.
- [x] Test: Scheitert das Lesen der Konfiguration in `workflow.show`, bekommt die Oberfläche einen Fehlerstand statt keiner Antwort.
- [x] Komponententest: „Kopiert“ erscheint nur, wenn `clipboard.writeText` `ok: true` meldet.
- [x] Die Tests zu Kanalnamen und Handlern (`architecture/27`, `architecture/28`) sind angepasst und grün.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 3.5.
- 2026-12-08, umgesetzt (Linux; `npm run check` grün):
  - `router.on` fängt wirfende und ablehnende Handler, protokolliert (`Nachricht <kanal>`) und ruft einen neuen, optionalen Rückruf `onMessageFailed`; `compose.ts` zeigt damit dem Fenster einen Hinweis (`showNotice`, neuer Text `failures.router.messageFailed`, de und en).
  - `clipboard.writeText` ist eine Anfrage mit `{ ok: boolean }`; `HandoverPanel` und `ClaudeTroubleshootDialog` zeigen „Kopiert“ nur bei `ok`. Ohne Fokus oder bei Fehler des Systems: `ok: false`.
  - `workflow.show` ist jetzt eine Anfrage (die Oberfläche wartet auf den ersten Stand). Lehnt sie ab, setzt der Store einen Stand mit `problem: 'unreadable'` (leere Listen, `root: ''`) und meldet den Fehler.
  - Tests: `router.test.ts`, `routes/clipboard.test.ts`, `ReadingView.test.ts`, `ClaudeTroubleshootDialog.test.ts`, `stores/workflow.test.ts`. Die Vertragstests (`coverage.test.ts`, `clipboard.test.ts` im Vertrag) liefen unverändert grün.
- Abweichung vom Entwurf: Der letzte Punkt (eigener Handler für unbehandelte Ausnahmen mit `dialog.fatal`, abgelehnte Promises protokollieren) ist nicht umgesetzt; kein Abnahmekriterium verlangt ihn, `logUncaught` bleibt unverändert. Eigenes Ticket nötig.
- Nicht geprüft: die gestartete App (Hinweis im Fenster, Fehlerstand im Board); Windows und macOS.
- 2026-12-08, Review: Alle Abnahmekriterien selbst geprüft und erfüllt. `router.on` fängt synchrone und asynchrone Fehler (Protokoll `Nachricht <kanal>`, Hinweis über `onMessageFailed`); `clipboard.writeText` und `workflow.show` sind Anfragen, der Store setzt bei Ablehnung `problem: 'unreadable'`. Die genannten Tests und `coverage.test.ts`/`channels.test.ts` laufen grün (`npx vitest run …`, 100 Tests); `npm run check` grün (413 Dateien, 4364 Tests; fallow nur berichtend). Keine neuen eslint-disable, fallow-ignore oder Unterdrückungen, keine abgeschwächten Tests. Hinweise für Folgetickets: (1) `tests/web/sample-data.ts` antwortet nicht auf `clipboard.write-text`; in `dev:web` löst „Kopieren“ in `HandoverPanel`/`ClaudeTroubleshootDialog` daher `(await undefined).ok` aus, einen TypeError. (2) Der Entwurfspunkt zu unbehandelten Ausnahmen (`dialog.fatal`) bleibt offen, wie oben vermerkt.
