# 49: Rückfrage in der App statt `window.confirm` beim Verlassen einer Canvas

**What to build:** Beim Verlassen einer Canvas mit ungespeicherten Änderungen fragt die App mit ihrem eigenen Dialog (`editing.ask`) statt mit `window.confirm`. Das folgt ADR 0011 und entfernt die letzte Systemrückfrage der Oberfläche.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt A4. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- `canLeave(written, unsaved, discard)` in `src/renderer/src/canvas/leave.ts:25` wird asynchron: `discard: () => Promise<boolean>`.
- `CanvasView.vue:546` nutzt `editing.ask` (`stores/editing.ts:112`) mit den Antworten Verwerfen und Abbrechen.
- Sichtbare Änderung: Der Dialog sieht aus wie die übrigen Rückfragen der App.

## Dateien

- `src/renderer/src/canvas/leave.ts` (+ Test)
- `src/renderer/src/components/canvas/CanvasView.vue` (+ Test)

## Risiken

- Die Kette der Verlassen-Wächter (`terminals.registerLeaveGuard`) wartet auf das Ergebnis; das Schließen einer Hälfte mit ungespeicherter Canvas prüfen.

## Abnahmekriterien

- [ ] Unit-Tests für `canLeave` mit allen drei Eingaben, auch für Abbrechen.
- [ ] Kein `window.confirm` mehr unter `src/renderer`.
- [ ] Die Texte der Rückfrage stehen im Katalog in beiden Sprachen.
- [ ] `npm run check` grün.

## Comments
