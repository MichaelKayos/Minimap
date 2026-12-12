---
stage: verify
---

# 10: Worktree zusammenführen über eine Session

**What to build:** „Zusammenführen …“ im Reiter „Worktrees“ öffnet die Vorlagenauswahl mit der neuen eingebauten Vorlage „Worktree zusammenführen“, die eine Session im Worktree startet; Minimap selbst merged nie.

**Type:** task

**Blocked by:** 09

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Abschnitt „Zusammenführen und Aufräumen“.

## Abnahmekriterien

- [x] Neue eingebaute Vorlage `worktree-zusammenfuehren` (deutsch und englisch): Stand des Basis-Branches übernehmen, Konflikte lösen, prüfen, dann lokal mergen oder einen PR öffnen, wie es die Agenten-Datei des Projekts vorsieht.
- [x] Neuer Einstieg für Vorlagen an einem Worktree; die Vorlage ist dort Standard.
- [x] Die Session startet im Worktree, ohne einen neuen anzulegen.
- [x] Minimap startet dabei keinen Git-Befehl außer denen aus ADR 0016.
- [x] Unit-Test für die Vorlage und den Einstieg.

## Comments

**2026-12-10:** Gebaut in Welle 2 (Commits `42ada996`..`507b52d5`), Prüfung am Ende.

**2026-12-10:** Gebaut, geprüft und in die Prüfspalte. Ergebnisse am Ende (Stand `db023535`): E2E-Stufe fake 157/157 grün; `quality:change -- --base f98fcacf` ohne neuen Befund; Typprüfung, Lint, Build, Budget und `quality` grün. `npm test` unter Last mit 9 Ausfällen (Zeitlimits in Lint-Regeltests, `templates.test.ts`, `explorer/watch.test.ts`), alle 59 Tests der fünf Dateien allein grün. Review (Spec, Zusammenspiel, Standards) mit Fix-Runde; Durchgang Verbesserung und Politur.

**2026-12-11:** Nach dem Merge von PR 20 (`4360d4a6`, 85 Konflikte gelöst) neu geprüft auf `09d50fbd`: `npm run check` grün (7600 Tests, Budget 679 kB von 960 kB); `quality:change` gegen den PR-20-Branch ohne neuen Befund. E2E-Stufe fake 171 grün, 7 rot; dieselben 7 scheitern auf `4360d4a6` ohne dieses Feature (Zwischenablage in 01, 02, 10, 11, 12). Die Rastermessung in 05 stockt gelegentlich auch auf der Basis (Leerlauf im Hauptprozess, kein Code der App).
