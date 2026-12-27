---
stage: verify
---

# 17: Rückfrage in der App statt `window.confirm` beim Verlassen einer Canvas

**Früher:** `technik/49`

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

- [x] Unit-Tests für `canLeave` mit allen drei Eingaben, auch für Abbrechen.
- [x] Kein `window.confirm` mehr unter `src/renderer`.
- [x] Die Texte der Rückfrage stehen im Katalog in beiden Sprachen.
- [x] `npm run check` grün.

## Comments

- Die Rückfrage ist `editing.ask` mit den Antworten „Verwerfen“ und „Abbrechen“ (Katalog `files.editing.discard/cancel`, Text `files.canvas.edit.discard`, beide schon in de und en vorhanden; keine neuen Texte). Vorgewählt ist „Abbrechen", Esc wählt es ebenfalls; die übrigen Rückfragen wählen den ersten Knopf vor.
- Die Kette der Wächter (`mayLeave`, `addLeaveCheck`) wartete schon auf ein `Promise`; kein Eingriff nötig. Kein Deadlock mit der Warteschlange von `ask`, weil `editing.confirmLeave` die Canvas-Wächter nicht innerhalb einer Frage aufruft.
- Nicht geprüft: das Schließen einer Hälfte mit ungespeicherter Canvas im echten Fenster (E2E läuft beim Koordinator). Ticket 33 (`leave.ts` auf `windowQuestions`) ist nicht Teil davon.
