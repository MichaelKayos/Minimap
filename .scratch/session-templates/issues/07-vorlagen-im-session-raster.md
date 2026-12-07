# 07: Vorlagen für „Neue Session“ im Session-Raster

**What to build:** Der Knopf „Neue Session“ im Session-Raster wird ein Split-Button: Der Pfeil öffnet die Vorlagenauswahl für den neuen Einstieg `session` (ohne Feature), und die gewählte Vorlage füllt den Prompt im Dialog „Neue Session“ vor.

**Type:** task

**Blocked by:** 05, 06

**Status:** needs-triage

## Abnahmekriterien

- [ ] Es gibt den Einstieg `session` („Session ohne Feature“) im Modell, im Reiter „Vorlagen“ und in der Dokumentation des Dateiformats.
- [ ] Der Hauptknopf „Neue Session“ im Session-Raster verhält sich wie bisher (Dialog mit leerem Prompt).
- [ ] Der Pfeil daneben öffnet die Vorlagenauswahl mit den Vorlagen für `session` und Vorschau; „Weiter“ öffnet den Dialog „Neue Session“ mit dem gewählten (ggf. bearbeiteten) Prompt, Ordner, Worktree und Modell bleiben wählbar.
- [ ] Eingebaute Vorgaben für `session` in de und en: Idee zu Feature, Worktree vorbereiten, Recherche und Grilling (ohne Ticket-Platzhalter); keine ist Standard.
- [ ] Tests decken den Einstieg, die Vorgaben und das Vorfüllen des Dialogs ab.

## Comments

- Wunsch des Nutzers (2026-12-07): Vorlagen auch ohne Feature nutzen, etwa um einen Worktree vorzubereiten oder aus einer Idee erst Feature und Tickets zu machen. Entscheidungen in `spec.md` unter „Umfang“ und „Festlegungen für die Umsetzung“.
