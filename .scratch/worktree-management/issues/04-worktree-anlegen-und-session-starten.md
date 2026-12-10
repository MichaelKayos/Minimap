---
stage: build
---

# 04: Worktree anlegen und die Session darin starten

**What to build:** Im Dialog „Neue Session“ lässt sich ein neuer Worktree wählen; Minimap legt ihn mit `git worktree add --lock` an und startet `claude` mit ihm als Startordner.

**Type:** task

**Blocked by:** 02, 03

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Abschnitte „Anlegen und Ort“, „Besitzer“ und „Start“.

## Abnahmekriterien

- [ ] Branch-Name nach Besitzer: `minimap/<feature>/<nn-slug>`, `minimap/<feature>` oder `minimap/session-<kurz>`; bei einem Namen, den es schon gibt, ein eindeutiger Zusatz.
- [ ] Basis ist der aktuelle `HEAD` des Hauptordners; im Dialog ist ein anderer Branch wählbar.
- [ ] Ort ab Werk `<Ordnername>.worktrees/<name>` neben dem Ordner.
- [ ] Sind im Hauptordner ungespeicherte Änderungen, warnt der Dialog „Ungespeicherte Änderungen bleiben im Hauptordner“ und startet trotzdem.
- [ ] Ist die Datei des Tickets neu oder geändert und nicht committet, kopiert Minimap genau diese Datei in den Worktree; sonst nichts.
- [ ] Ohne Git, ohne Repo oder ohne Commit ist die Auswahl ausgegraut und sagt den Grund als Wort.
- [ ] Die Session wird wie bisher mit `claude --bg …` gestartet, nur mit dem Worktree als Startordner; keine Hooks, keine Änderung der Claude-Konfiguration.
- [ ] Unit-Tests für Branch-Namen, Basis und Warnung; e2e für einen Start im Worktree mit dem Ersatzteil von `git`.

## Comments

**2026-12-10 (aus dem Review von 03):**

- `addWorktree` hat 300 s Zeitlimit; ein Abbruch beendet nur den Hauptprozess von `git` und kann einen halb angelegten, gesperrten Worktree hinterlassen.
- Für die Wahl einer anderen Basis (Q14) fehlt dem Port ein Befehl, der die Branches auflistet; er wäre neu nach ADR 0016.
- Branch- und Basisnamen, die `isSafeRefName` (`src/shared/git/ref-name.ts`) ablehnt, ergeben `{ reason: 'refused' }`, ohne dass `git` startet.

**2026-12-10:** Gebaut in Welle 1 (Commits `e479bdc3`..`6fc0d7db`), Prüfung am Ende.
