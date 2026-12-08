---
stage: verify
---

# 27: Rückfrage beim Beenden der App in der Oberfläche statt als Systemmeldung

**What to build:** Die Rückfrage „Minimap beenden? … arbeitet noch.“ erscheint als Dialog im Fenster, im Stil der App, und hält die E2E-Läufe nicht mehr auf.

**Type:** task

**Status:** ready-for-agent

## Was passiert

Beendet man Minimap, während eine Session läuft, fragt die App mit einer Meldung des Systems (`dialog.showMessageBox`). Sie sieht anders aus als die übrigen Rückfragen der App, etwa vor dem Beenden einer Session (`StopQuestionDialog`). In der E2E-Suite wartet sie beim Beenden der App (`shutdown()` im Harness, auch bei `restartApp()`) auf eine Antwort: Das Harness gibt nach 15 s auf und beendet den Prozess hart, und solange steht die Meldung auf dem Bildschirm des Nutzers.

## Was passieren sollte

- Die Rückfrage erscheint als Dialog im Fenster (`modal-dialog`, `simple-dialog`), mit denselben Texten (`dialogs.quit.*`) und denselben drei Antworten: „Im Hintergrund weiterlaufen lassen“ (vorgewählt), „N laufende beenden“, „Abbrechen“. Esc und ✕ brechen ab.
- Gefragt wird im Fenster mit dem Fokus, sonst in einem Umgebungs-Fenster, sonst in einem anderen offenen Fenster; dieses kommt nach vorn. Nur wenn kein Fenster eine bereite Oberfläche hat, fragt die App wie bisher mit der Meldung des Systems.
- Schließt, lädt neu oder stürzt das gefragte Fenster ab, gilt die Frage als abgebrochen; die App bleibt offen.
- Das E2E-Harness beantwortet die Rückfrage beim Beenden mit „Im Hintergrund weiterlaufen lassen“ (wie bisher das harte Ende: keine Session wird beendet), ohne zu warten und ohne Meldung des Systems.

## Abnahmekriterien

- [x] Die Rückfrage beim Beenden erscheint als Dialog im Fenster mit den Texten aus `dialogs.quit` und den drei Antworten; „Im Hintergrund weiterlaufen lassen“ hat den Fokus, Esc bricht ab.
- [x] Ohne bereites Fenster fragt die App mit der Meldung des Systems; die Entscheidung steht in einem ADR.
- [x] Schließt oder lädt das gefragte Fenster neu, bricht die Frage ab.
- [x] Unit-Tests für die Wahl des Fensters, die Antwort und den Abbruch.
- [x] E2E (echte Plattform): Mit laufender Session zeigt „Beenden“ den Dialog im Fenster, keine Meldung des Systems; Esc und „Abbrechen“ lassen die App offen.
- [x] Das Harness beantwortet die Rückfrage beim Beenden; `npm run test:e2e` läuft ohne die Wartezeit von 15 s und ohne sichtbare Meldung des Systems.

## Comments

- Umgesetzt: `src/main/quit-question.ts`, `window-question.ts` (gemeinsam mit der Rückfrage vor dem Beenden einer Session), `QuitQuestionDialog.vue` in `App.vue`, ADR 0011. Harness: `answerQuitQuestion` in `shutdown()` (gilt auch für `restartApp()`). `npm run test:e2e` lief komplett grün, ohne hartes Beenden nach 15 s.
