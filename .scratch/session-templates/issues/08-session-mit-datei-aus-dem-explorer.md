# 08: Session mit Datei aus dem Explorer

**What to build:** Das Kontextmenü einer Datei im Explorer bekommt „Neue Session mit Datei…“: Es öffnet die Vorlagenauswahl (Vorlagen für `session` plus „Keine Vorlage“) und danach den Dialog „Neue Session“ mit der Datei im Prompt.

**Type:** task

**Blocked by:** 07

**Status:** needs-triage

## Abnahmekriterien

- [ ] Rechtsklick auf eine Datei im Explorer zeigt „Neue Session mit Datei…“ (de/en); auf Ordnern erscheint der Eintrag nicht.
- [ ] Der Eintrag öffnet die Vorlagenauswahl mit den Vorlagen des Einstiegs `session` und „Keine Vorlage“ an erster Stelle, mit Vorschau des fertigen Prompts.
- [ ] „Weiter“ öffnet den Dialog „Neue Session“ mit dem Prompt: die Datei als Erwähnung (`@pfad`, wie beim Ziehen auf „Neue Session“) am Anfang, oder an der Stelle von `{{datei}}`/`{{file}}`, wenn die Vorlage den Platzhalter nutzt. Ordner, Worktree und Modell bleiben wählbar.
- [ ] Tests decken den Menüeintrag (nur Dateien), das Einsetzen der Datei mit und ohne Platzhalter und „Keine Vorlage“ ab.

## Comments

- Wunsch des Nutzers (2026-12-07): eine Datei per Rechtsklick an eine neue Session hängen und dabei eine Vorlage wählen können. Entschieden: Vorlagen des Einstiegs `session` wiederverwenden, ein einziger Menüeintrag, der immer die Auswahl öffnet.
