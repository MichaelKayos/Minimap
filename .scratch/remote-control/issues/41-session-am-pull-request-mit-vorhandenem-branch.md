---
stage: verify
---

# 41: Session am Pull Request auch bei vorhandenem Branch

**What to build:** Liegt der Branch eines Pull Requests auf dem Rechner, aber in keinem Worktree, beginnt die Session trotzdem.

**Type:** bug

**Blocked by:** None

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 38

**Anforderungen:** A1

## Abnahmekriterien

- [x] Der Worktree checkt den vorhandenen Branch aus; er rückt vorher nur vorwärts, eigene Commits bleiben.
  - Prüfung: critical · Test mit echtem Git · `handed-pulls.real-git.test.ts`
- [x] Ohne Antwort vom Git-Server gilt der Stand auf dem Rechner; eine Antwort an den Autopiloten beginnt dann nicht.
  - Prüfung: standard · Unit-Test · `pull-sessions.test.ts`, `pull-answer.test.ts`

## Comments
