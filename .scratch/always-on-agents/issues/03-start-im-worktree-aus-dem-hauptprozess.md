# 03: Start im Worktree aus dem Hauptprozess

**What to build:** Der Hauptprozess kann ein Ticket ohne Klick starten: Worktree anlegen oder wiederverwenden, vorbereiten, `claude --bg` mit der Vorlage starten und `stage` und `sessions:` in die Kopie des Tickets im Worktree schreiben.

**Type:** task

**Blocked by:** worktree-management/04, worktree-management/06, worktree-management/07

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Q6, Q11, Q12, Q14, Q15, Q16, Q24, Q33.

## Abnahmekriterien

- [ ] Der Worktree wird zuerst angelegt (Basis: aktueller `HEAD` des Hauptordners, Branch `minimap/<feature>/<nn-slug>`); hat das Ticket schon einen, startet die Session darin (Q6, Q12, Q24).
- [ ] Gestartet wird mit `claude --bg` und dem Prompt der Vorlage, mit Modell, Effort und Berechtigungsmodus aus der Autopilot-Konfiguration; ab Werk „Automatisch“, mit Rückfall auf „Änderungen annehmen“, wenn die Claude-Konfiguration `auto` ausblendet; „Alles erlauben“ nie (Q15, Q16).
- [ ] `stage` (Zielspalte) und `sessions:` schreibt der Hauptprozess in die Kopie des Tickets im Worktree, nie in den Hauptordner (Q11, Q12).
- [ ] Scheitert Vorbereitung oder Start, bleibt der Worktree, es startet keine Session, und das Ergebnis ist ein Grund aus einer geschlossenen Menge (*Vorbereitung gescheitert*, *Start gescheitert*), keine Ausnahme; die Ausgabe des gescheiterten Schritts wird für den Dialog aufbewahrt (Q14, Q33).
- [ ] Keine Hooks, keine Änderung der Claude-Konfiguration.
- [ ] Unit-Tests mit Fakes für `git` und `claude`; e2e für einen Start ohne Klick mit dem Ersatzteil von `claude`.

## Comments
