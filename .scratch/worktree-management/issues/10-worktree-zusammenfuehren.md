---
stage: build
---

# 10: Worktree zusammenführen über eine Session

**What to build:** „Zusammenführen …“ im Reiter „Worktrees“ öffnet die Vorlagenauswahl mit der neuen eingebauten Vorlage „Worktree zusammenführen“, die eine Session im Worktree startet; Minimap selbst merged nie.

**Type:** task

**Blocked by:** 09

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Abschnitt „Zusammenführen und Aufräumen“.

## Abnahmekriterien

- [ ] Neue eingebaute Vorlage `worktree-zusammenfuehren` (deutsch und englisch): Stand des Basis-Branches übernehmen, Konflikte lösen, prüfen, dann lokal mergen oder einen PR öffnen, wie es die Agenten-Datei des Projekts vorsieht.
- [ ] Neuer Einstieg für Vorlagen an einem Worktree; die Vorlage ist dort Standard.
- [ ] Die Session startet im Worktree, ohne einen neuen anzulegen.
- [ ] Minimap startet dabei keinen Git-Befehl außer denen aus ADR 0016.
- [ ] Unit-Test für die Vorlage und den Einstieg.

## Comments

**2026-12-10:** Gebaut in Welle 2 (Commits `42ada996`..`507b52d5`), Prüfung am Ende.
