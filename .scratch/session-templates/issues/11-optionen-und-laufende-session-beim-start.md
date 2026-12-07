---
stage: verify
---
# 11: „Mit Optionen…“ im Auswahldialog und Rückfrage bei laufender Session

**What to build:** Der Auswahldialog bekommt neben „Starten“ den sichtbaren Weg „Mit Optionen…“ in den Dialog „Neue Session“ (Prompt vorgefüllt, bei Tickets mit Ticket-Block), und ein Start auf einem Ticket mit laufender Session fragt zuerst nach.

**Type:** task

**Blocked by:** 05

**Status:** claimed

## Abnahmekriterien

- [x] Der Start-Knopf im Auswahldialog ist geteilt: „Starten“ startet wie bisher, „Mit Optionen…“ öffnet den Dialog „Neue Session“ mit dem gewählten (ggf. bearbeiteten) Prompt; Ordner, Worktree und Modell sind wählbar.
- [x] Bei Ticket-Einstiegen zeigt der Dialog den Ticket-Block wie früher (Verschieben in die Zielspalte der Vorlage beim Start, Hinweis auf schon verknüpfte Sessions) und verknüpft die Session mit dem Ticket.
- [x] Hat das Ticket eine laufende Session, fragt ein Klick auf den Start-Knopf der Karte oder in den Ticket-Details zuerst: „Zur Session wechseln“ (öffnet sie) oder „Trotzdem neue starten“; „Abbrechen“ tut nichts.
- [x] Jede Funktion ist über einen sichtbaren Knopf erreichbar; keine reine Tastenkombination.
- [x] Zusätzlich (Ergänzung des Nutzers): Alt+Klick auf den Start-Knopf von Ticket-Karte, Ticket-Details, „Neue Session“ im Board und „Anlegen + …“ in den Anlegen-Dialogen überspringt die Auswahl und öffnet den Dialog „Neue Session“ mit der Standard-Vorlage (bei Tickets mit Ticket-Block), wie Auswahl → „Mit Optionen…“. Die Rückfrage bei laufender Session kommt trotzdem zuerst. Der Tooltip nennt den Kurzweg („Alt+Klick: mit Optionen“).
- [x] Unit-Tests für die Rückfrage-Bedingung und den Weg in den Dialog; e2e für „Mit Optionen…“ und für die Rückfrage.

## Comments

- Entscheidung des Nutzers (2026-12-07): Ticket 05 startet beim Klick sofort und hatte damit die Optionen des Dialogs „Neue Session“ und den Hinweis auf laufende Sessions verloren. Gewählt: sichtbarer Weg „Mit Optionen…“ im Auswahldialog plus Rückfrage; keine versteckte Tastenkombination (Alt-Klick wurde verworfen).
- Umsetzung (2026-12-07):
  - **„Laufend“** heißt hier: eine verknüpfte, nicht archivierte Session, deren Prozess lebt (Ort App, fremdes Terminal oder Hintergrund, Status nicht *beendet*; `liveSession` in `src/shared/workflow/board.ts`). Das umfasst *braucht dich*, *läuft*, *frei* und eine eben gefundene ohne Status, und alle verknüpften Sessions zählen, nicht nur die dringendste. Grund: Bei *braucht dich* und *läuft* zeigen Karte und Details statt des Starts „Session öffnen“; praktisch fragt der Start also bei *frei*. Eine bloß dem Status nach „laufende“ Definition träfe den sichtbaren Knopf nie.
  - Die Rückfrage (`StartQuestionDialog.vue`, einmal in `WorkflowView`) hängt am Hauptknopf von Karte und Details, auch Strg+Enter in den Details. Der Start aus dem Auswahldialog fragt nicht: Wer dort wählt, hat sich schon entschieden.
  - „Mit Optionen…“ ist ein zweiter, sichtbarer Knopf neben „Session starten“ (kein verbundener Split-Button: ein heller Knopf je Ansicht). Strg+Enter bleibt beim Start. Am Einstieg `session` fehlt er, dort führt „Weiter“ ohnehin in den Dialog.
  - In „Neues Ticket“, „Neuer Bug“ und „Neues Feature“ heißt er „Anlegen, mit Optionen…“: Angelegt wird zuerst, der Dialog „Neue Session“ kommt danach (beim Ticket, sobald der Wächter es gelesen hat; ohne „Session startet …“). Bricht man ihn ab, bleibt das Angelegte ohne Session.
  - „Neues Feature“ verknüpft die Session wie der Sofortstart still mit „Erstes Konzept“ (`DialogPreset.link`), ohne Ticket-Block; „Neue Session“ im Board verknüpft nichts.
  - Alt+Klick in den Anlegen-Dialogen: Der Klick merkt sich die Taste vor dem Abschicken; Strg+Enter startet dort wie bisher.
- Geprüft: `npm run typecheck`, `npm run lint`, `npm test` (alle grün); e2e „session-templates/11“ (Auswahl → „Mit Optionen…“ mit Prompt und Ticket-Block, Alt+Klick an der Karte, Rückfrage an Karte und Details mit Abbrechen, Esc, „Zur Session wechseln“, „Trotzdem neue starten“). Die ganze Stufe `fake` lief vor der Alt-Ergänzung grün (138).
- Nicht geprüft: nur gegen den nachgebauten `claude`; Alt+Klick in Details, Board und Anlegen-Dialogen nur per Unit-Test der Store-Funktionen, nicht im e2e; „Mit Optionen…“ nach „Neues Ticket“/„Neues Feature“ nur per Unit-Test; ein echter Start aus dem Dialog mit Verknüpfung nur über den schon vorhandenen Weg (Ticket-Block wie vor Ticket 05), nicht neu im e2e.
