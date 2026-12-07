# 11: „Mit Optionen…“ im Auswahldialog und Rückfrage bei laufender Session

**What to build:** Der Auswahldialog bekommt neben „Starten“ den sichtbaren Weg „Mit Optionen…“ in den Dialog „Neue Session“ (Prompt vorgefüllt, bei Tickets mit Ticket-Block), und ein Start auf einem Ticket mit laufender Session fragt zuerst nach.

**Type:** task

**Blocked by:** 05

**Status:** needs-triage

## Abnahmekriterien

- [ ] Der Start-Knopf im Auswahldialog ist geteilt: „Starten“ startet wie bisher, „Mit Optionen…“ öffnet den Dialog „Neue Session“ mit dem gewählten (ggf. bearbeiteten) Prompt; Ordner, Worktree und Modell sind wählbar.
- [ ] Bei Ticket-Einstiegen zeigt der Dialog den Ticket-Block wie früher (Verschieben in die Zielspalte der Vorlage beim Start, Hinweis auf schon verknüpfte Sessions) und verknüpft die Session mit dem Ticket.
- [ ] Hat das Ticket eine laufende Session, fragt ein Klick auf den Start-Knopf der Karte oder in den Ticket-Details zuerst: „Zur Session wechseln“ (öffnet sie) oder „Trotzdem neue starten“; „Abbrechen“ tut nichts.
- [ ] Jede Funktion ist über einen sichtbaren Knopf erreichbar; keine reine Tastenkombination.
- [ ] Unit-Tests für die Rückfrage-Bedingung und den Weg in den Dialog; e2e für „Mit Optionen…“ und für die Rückfrage.

## Comments

- Entscheidung des Nutzers (2026-12-07): Ticket 05 startet beim Klick sofort und hatte damit die Optionen des Dialogs „Neue Session“ und den Hinweis auf laufende Sessions verloren. Gewählt: sichtbarer Weg „Mit Optionen…“ im Auswahldialog plus Rückfrage; keine versteckte Tastenkombination (Alt-Klick wurde verworfen).
