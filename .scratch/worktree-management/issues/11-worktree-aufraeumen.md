# 11: Worktree aufräumen

**What to build:** Ist ein Worktree zusammengeführt und sauber und läuft keine Session darin, bietet Minimap „Aufräumen“ an; nach einer Rückfrage entfernt sie Worktree und Branch.

**Type:** task

**Blocked by:** 09

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Abschnitt „Zusammenführen und Aufräumen“.

## Abnahmekriterien

- [ ] „Aufräumen“ als Knopf im Reiter „Worktrees“ und in dessen Menü ⋯, nicht auf der Session-Karte (Q27), nur bei „zusammengeführt“, sauber und ohne laufende Session; keine Benachrichtigung, keine Nachfrage von selbst.
- [ ] Die Rückfrage nennt die Sessions, die danach nicht mehr fortsetzbar sind, und die ignorierten Dateien, die verloren gehen (etwa `.env`).
- [ ] Ausführung: Sperre lösen, `git worktree remove` ohne `--force`, dann `git branch -d`. Scheitert ein Schritt, bleibt alles stehen und der Grund steht da.
- [ ] Ein Worktree mit ungespeicherter Arbeit oder nicht zusammengeführten Commits wird nie gelöscht; ist sein Ticket geschlossen, zeigt der Reiter den Zustand.
- [ ] Sessions eines aufgeräumten Worktrees stehen danach unter „n beendet“, nur lesbar, mit dem Ort „Worktree entfernt“.
- [ ] Unit-Tests für die Bedingung des Angebots; e2e für Aufräumen mit dem Ersatzteil von `git`.

## Comments
