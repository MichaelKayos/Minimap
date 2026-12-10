---
stage: verify
---

# 04: Worktree anlegen und die Session darin starten

**What to build:** Im Dialog „Neue Session“ lässt sich ein neuer Worktree wählen; Minimap legt ihn mit `git worktree add --lock` an und startet `claude` mit ihm als Startordner.

**Type:** task

**Blocked by:** 02, 03

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Abschnitte „Anlegen und Ort“, „Besitzer“ und „Start“.

## Abnahmekriterien

- [x] Branch-Name nach Besitzer: `minimap/<feature>/<nn-slug>`, `minimap/<feature>` oder `minimap/session-<kurz>`; bei einem Namen, den es schon gibt, ein eindeutiger Zusatz.
- [x] Basis ist der aktuelle `HEAD` des Hauptordners; im Dialog ist ein anderer Branch wählbar.
- [x] Ort ab Werk `<Ordnername>.worktrees/<name>` neben dem Ordner.
- [x] Sind im Hauptordner ungespeicherte Änderungen, warnt der Dialog „Ungespeicherte Änderungen bleiben im Hauptordner“ und startet trotzdem.
- [x] Ist die Datei des Tickets neu oder geändert und nicht committet, kopiert Minimap genau diese Datei in den Worktree; sonst nichts.
- [x] Ohne Git, ohne Repo oder ohne Commit ist die Auswahl ausgegraut und sagt den Grund als Wort.
- [x] Die Session wird wie bisher mit `claude --bg …` gestartet, nur mit dem Worktree als Startordner; keine Hooks, keine Änderung der Claude-Konfiguration.
- [x] Unit-Tests für Branch-Namen, Basis und Warnung; e2e für einen Start im Worktree mit dem Ersatzteil von `git`.

## Comments

**2026-12-10 (aus dem Review von 03):**

- `addWorktree` hat 300 s Zeitlimit; ein Abbruch beendet nur den Hauptprozess von `git` und kann einen halb angelegten, gesperrten Worktree hinterlassen.
- Für die Wahl einer anderen Basis (Q14) fehlt dem Port ein Befehl, der die Branches auflistet; er wäre neu nach ADR 0016.
- Branch- und Basisnamen, die `isSafeRefName` (`src/shared/git/ref-name.ts`) ablehnt, ergeben `{ reason: 'refused' }`, ohne dass `git` startet.

**2026-12-10:** Gebaut in Welle 1 (Commits `e479bdc3`..`6fc0d7db`), Prüfung am Ende.

**2026-12-10:** Gebaut, geprüft und in die Prüfspalte. Ergebnisse am Ende (Stand `db023535`): E2E-Stufe fake 157/157 grün; `quality:change -- --base f98fcacf` ohne neuen Befund; Typprüfung, Lint, Build, Budget und `quality` grün. `npm test` unter Last mit 9 Ausfällen (Zeitlimits in Lint-Regeltests, `templates.test.ts`, `explorer/watch.test.ts`), alle 59 Tests der fünf Dateien allein grün. Review (Spec, Zusammenspiel, Standards) mit Fix-Runde; Durchgang Verbesserung und Politur.

**2026-12-11:** Nach dem Merge von PR 20 (`4360d4a6`, 85 Konflikte gelöst) neu geprüft auf `09d50fbd`: `npm run check` grün (7600 Tests, Budget 679 kB von 960 kB); `quality:change` gegen den PR-20-Branch ohne neuen Befund. E2E-Stufe fake 171 grün, 7 rot; dieselben 7 scheitern auf `4360d4a6` ohne dieses Feature (Zwischenablage in 01, 02, 10, 11, 12). Die Rastermessung in 05 stockt gelegentlich auch auf der Basis (Leerlauf im Hauptprozess, kein Code der App).
