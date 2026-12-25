# 82: Bug: Nach „Umbenennen“ einer Shell bleibt die Tastatur auf ⋯

**What to build:** Wer eine Shell aus ⋯ ihres Feldes umbenennt oder den Dialog abbricht, tippt danach wieder in die Shell, wie bei einer Session.

**Type:** bug

**Status:** needs-triage

## Was passiert

Nach dem Dialog gibt `ModalDialog.vue` den Fokus an ⋯ zurück. Damit das Terminal ihn danach nimmt, muss ⋯ ihn abgeben (`menuToRelease` in `src/renderer/src/terminal/terminal-focus.ts`). Der Beobachter in `src/renderer/src/composables/use-shell-terminal.ts` hört dafür nur auf `editing.asking`, also auf die Rückfrage von „Terminal schließen“. „Umbenennen“ öffnet `dialogs.open` mit `kind: 'rename-shell'`; danach gibt ⋯ den Fokus nicht ab, und was man tippt, geht verloren. Bei einer Session wertet `use-session-terminal-focus.ts` „Umbenennen“ mit aus.

## Was passieren sollte

Nach Esc, „Abbrechen“ und Bestätigen liegt die Tastatur in der Shell. Andere Auslöser (Kachel, Liste der Terminals) behalten ihren Fokus.

## Schritte zum Nachstellen

1. Eine Shell in einem Feld öffnen und tippen.
2. ⋯ am Feld, „Umbenennen …“, dann Esc.
3. Tippen: Nichts kommt in der Shell an.

## Abnahmekriterien

- [ ] Ein Test in `ShellTerminal.dialog-focus.test.ts` stellt Abbrechen und Bestätigen aus ⋯ nach: vor der Änderung rot, danach hat das Terminal den Fokus.
  - Prüfung: standard · Ausgabe vor und nach der Änderung im Kommentar · manual
- [ ] Aus der Kachel und aus der Liste der Terminals geöffnet, liegt der Fokus nach dem Dialog wie vorher.
  - Prüfung: standard · Komponententest je Auslöser · manual
- [ ] In der App zeigen die Schritte den Fehler nicht mehr.
  - Prüfung: standard · Zeichen kommt an, Weg im Kommentar · manual

## Comments

- 2026-12-25, aus der Freigabeprüfung des App-Rahmens (REL-85, P2, hält nicht auf). Sie sah es in der App nach Esc, Abbrechen und Bestätigen, mit Maus und Tastatur, auf `68afc9ecd` und ebenso auf `bd8fa8bdc`; also älter als der Umbau. oberflaechen-architektur/74 nennt den Fall im Kommentar offen.
- 2026-12-25, die Ursache am Code gelesen auf `8ca2230b5`; nicht nachgestellt.
