# 28: Clickdummy: „Neues Terminal“ und die Shell-Kachel

**What to build:** Ein klickbarer Clickdummy (Skill `ui-clickdummy`) zeigt die Karte „Neue Session“ mit dem dritten Knopf „Neues Terminal“, die Shell-Kachel in beiden Zuständen, die Gruppe „Terminals“ im Reiter „Sessions“ und die Rückfragen beim Schließen.

**Type:** prototype

**Status:** needs-triage

Plan: [Shell](../specs/shell.md).

## Abnahmekriterien

- [ ] Clickdummy unter `.scratch/terminal/prototype/shell/` im echten Stil der App.
- [ ] Karte „Neue Session“ mit „Neues Terminal“ neben „Mit Optionen“ und „Vorlage wählen …“, auch im Zustand „Claude Code nicht bereit“ (Knopf bleibt an).
- [ ] Shell-Kachel im Raster zwischen Sessions: *offen* und *beendet (Code 1)* mit „Schließen“ und „Neu öffnen“, Titel und Startordner; klar von einer Session unterscheidbar.
- [ ] Reiter „Sessions“ mit der Gruppe „Terminals“.
- [ ] Rückfrage beim Schließen einer offenen Shell-Kachel und der Dialog beim Beenden mit „2 Terminals werden geschlossen“.
- [ ] Der Nutzer hat den Clickdummy gesehen; Änderungen daraus stehen im Plan oder in den Tickets 29 bis 34.

## Comments

- 2026-12-09, angelegt aus dem Grilling zur Shell.
