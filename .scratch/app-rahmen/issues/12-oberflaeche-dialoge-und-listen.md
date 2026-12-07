# 12: Oberfläche III: Neue Session, Umbenennen, Beenden, Hinweise, Listen

**Früher:** `i18n/07`

**What to build:** Die übrigen Komponenten über den Katalog: `NewSessionDialog`, `RenameDialog`, `RenameButton`, `StopButton`, `StopQuestionDialog`, `ResumeButton`, `StartTerminal`, `StartupHint`, `TakeOverHint`, `ArchiveList`, `EndedList`, `start-steps.ts`, `App.vue`.

- Auswahlwerte in `NewSessionDialog` (Modelle, Rechte-Modi) behalten ihre Werte für `claude` (Art C); nur die Beschriftung wird übersetzt.

**Blocked by:** 06

**Status:** resolved

- [x] Kein deutscher Text der Art A mehr in diesen Dateien
- [x] Die an `claude` übergebenen Werte von „Neue Session mit Optionen“ sind in beiden Sprachen gleich (Test)

## Comments

- Texte in `src/shared/i18n/{de,en}/sessionDialogs.ts`, gruppiert nach `newSession`, `rename`, `stop`, `resume`, `startupHint`, `lists`; dazu gemeinsam `closeDialog` und `cancel`.
- Übersetzt: `NewSessionDialog`, `RenameDialog`, `RenameButton`, `StopButton`, `StopQuestionDialog`, `ResumeButton`, `StartupHint`, `ArchiveList`, `EndedList`. `StartTerminal`, `AppIcon`, `BrandLogo` haben keinen Text der Art A.
- `start-steps.ts` und `StartSteps.vue` waren schon mit Ticket 01 erledigt; `App.vue` und `TakeOverHint.vue` gehörten nicht zu diesem Durchgang und sind noch offen (`TakeOverHint.vue` hat noch deutschen Text: Titel, „Dialog schließen“, Anleitung, „Befehl kopiert.“ …). Deshalb ist der erste Haken noch offen und das Ticket nicht erledigt.
- Neue Session: Die Auswahl baut `src/renderer/src/new-session-options.ts` (`newSessionOptions(messages, defaults)`). Werte kommen weiter aus `shared/new-session.ts`, nur „Standard“/„Default“ und der Hinweis bei `bypassPermissions` aus dem Katalog. `new-session-options.test.ts` prüft, dass die Werte in beiden Sprachen gleich sind. Die Namen der Modelle, Efforts und Modi bleiben unübersetzt (Begriffe von Claude Code).
- `StartupHint`: `problem.fix.action` (`'Installieren' | 'Aktualisieren'`) dient als fester Schlüssel; der Satz kommt aus dem Katalog. `problem.missing` und `problem.details` baut der Hauptprozess (`main/claude-check.ts`) noch deutsch: Sache von Ticket 04.
- Noch deutsch, aber nicht in diesen Dateien: die Gründe aus `renameBlock` (`shared/session.ts`) und `stopOption` (`stores/terminals.ts`), die `RenameButton`, `StopButton` und `RenameDialog` anzeigen; Frage und Text von `StopQuestion` aus dem Hauptprozess (Ticket 03).
- Nachtrag bei der Zusammenführung: `TakeOverHint.vue` und `App.vue` hat Ticket 05 übersetzt, die Gründe aus `renameBlock` und `stopOption` folgen jetzt der Sprache (siehe 05), `problem.missing` aus `claude-check.ts` hat Ticket 04 übernommen, die Frage zum Beenden Ticket 03. Der Wächter aus 09 findet keinen festen Text mehr.
