---
stage: verify
---

# 03: Start im Worktree aus dem Hauptprozess

**What to build:** Der Hauptprozess kann ein Ticket ohne Klick starten: Worktree anlegen oder wiederverwenden, vorbereiten, `claude --bg` mit der Vorlage starten und `stage` und `sessions:` in die Kopie des Tickets im Worktree schreiben.

**Type:** task

**Blocked by:** worktree-management/04, worktree-management/06, worktree-management/07

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Q6, Q11, Q12, Q14, Q15, Q16, Q24, Q33.

## Abnahmekriterien

- [x] Der Worktree wird zuerst angelegt (Basis: aktueller `HEAD` des Hauptordners, Branch `minimap/<feature>/<nn-slug>`); hat das Ticket schon einen, startet die Session darin (Q6, Q12, Q24).
- [x] Gestartet wird mit `claude --bg` und dem Prompt der Vorlage, mit Modell, Effort und Berechtigungsmodus aus der Autopilot-Konfiguration; ab Werk „Automatisch“, mit Rückfall auf „Änderungen annehmen“, wenn die Claude-Konfiguration `auto` ausblendet; „Alles erlauben“ nie (Q15, Q16).
- [x] `stage` (Zielspalte) und `sessions:` schreibt der Hauptprozess in die Kopie des Tickets im Worktree, nie in den Hauptordner (Q11, Q12).
- [x] Scheitert Vorbereitung oder Start, bleibt der Worktree, es startet keine Session, und das Ergebnis ist ein Grund aus einer geschlossenen Menge (*Vorbereitung gescheitert*, *Start gescheitert*), keine Ausnahme; die Ausgabe des gescheiterten Schritts wird für den Dialog aufbewahrt (Q14, Q33).
- [x] Keine Hooks, keine Änderung der Claude-Konfiguration.
- [x] Unit-Tests mit Fakes für `git` und `claude`; e2e für einen Start ohne Klick mit dem Ersatzteil von `claude`.

## Comments

**2026-12-11:** gebaut in Welle 1 auf `feature/always-on-agents` (Commits `f2149fee`, `ef88ddc9`, `7d677479`, `c6911959`, `9f6bbe1d`, `e4ad0745`, `06c878be`), Prüfung am Ende.

**2026-12-11, Prüfung am Ende (implement-feature):** auf `feature/always-on-agents` `npm run check` grün (668 Dateien, 8079 Tests, Coverage, Build, Budget, quality); `npm run quality:change -- --base 3a6a769d` ohne neue Befunde; Fake-E2E 182 bestanden, die zwei roten Fälle (14 Anordnung, 15 Tastatur) zählten den neuen Knopf „Autopilot“ nicht mit, angepasst und einzeln grün. Reviews (Spec, Integration, Standards) ohne P0, alle P1 behoben; Verbesserungs- und Polierdurchgang gemacht. Von Hand prüfen: Autopilot in der echten App einschalten, ein Ticket aus Ready bis in die Prüfspalte laufen lassen, Vertrauensabfrage von Claude im neuen Worktree-Ordner beobachten.
