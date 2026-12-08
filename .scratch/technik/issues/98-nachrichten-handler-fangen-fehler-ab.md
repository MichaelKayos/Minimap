# 98: Nachrichten-Handler fangen Fehler ab; Kopieren meldet sein Ergebnis

**What to build:** Ein Handler für eine Nachricht (`send`) läuft im Router ohne Fangnetz: Wirft er, ist das eine unbehandelte Ausnahme im Hauptprozess; scheitert er asynchron, erfährt es niemand. Der Router fängt beides ab, und `clipboard.writeText` wird eine Anfrage, damit „Kopiert“ nur nach einem Kopieren erscheint.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 3.5. Plan: [Fundament](../specs/fundament.md), Welle 0.

## Entwurf

- `src/main/ipc/router.ts:107` ruft `listener(input, event.sender)` ohne `try`. `routes/workflow.ts:109-112` ist ein asynchroner Nachrichten-Handler ohne `catch`: Lehnt `configOf` ab, wartet das Board für immer auf `workflow.snapshot`.
- `router.on` fängt synchrone und asynchrone Fehler, protokolliert sie und zeigt dem Fenster einen Hinweis (`window-notice.ts`).
- `clipboard.writeText` wird `request` mit `{ ok: boolean }`. `HandoverPanel.vue:27-30` und `ClaudeTroubleshootDialog.vue:28-30` zeigen „Kopiert“ nur bei `ok`. `routes/clipboard.ts:22` überspringt das Schreiben ohne Fokus; der Router weist zu langen Text ab.
- `workflow.show` prüfen: Wenn die Oberfläche auf den ersten Stand wartet, ist eine Anfrage richtig.
- Unbehandelte Ausnahmen: `logUncaught` (`logger.ts:126-129`) beobachtet nur. Ein eigener Handler zeigt `dialog.fatal` mit Text aus dem Katalog; abgelehnte Promises werden protokolliert.

## Abnahmekriterien

- [ ] Test: Ein Nachrichten-Handler, der wirft, und einer, der ablehnt, führen zu einer Zeile im Protokoll und nicht zu einer unbehandelten Ausnahme.
- [ ] Test: Scheitert das Lesen der Konfiguration in `workflow.show`, bekommt die Oberfläche einen Fehlerstand statt keiner Antwort.
- [ ] Komponententest: „Kopiert“ erscheint nur, wenn `clipboard.writeText` `ok: true` meldet.
- [ ] Die Tests zu Kanalnamen und Handlern (`technik/59`, `60`) sind angepasst und grün.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 3.5.
