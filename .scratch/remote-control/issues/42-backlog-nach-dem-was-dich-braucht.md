---
stage: verify
---

# 42: Rote CI braucht dich, „In Arbeit“ heißt „Offen“

**What to build:** Ein Pull Request mit roter CI steht unter „Braucht dich“, solange niemand daran arbeitet. Die letzte Gruppe heißt „Offen“.

**Type:** task

**Blocked by:** None

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 39

**Anforderungen:** A1

## Abnahmekriterien

- [x] Arbeitet eine Session oder der Autopilot daran, bleibt er in seiner Gruppe.
  - Prüfung: standard · Unit-Test · `pulls.test.ts`, `pull-list.node.test.ts`
- [x] Die Zahl am Reiter zählt rote CI mit; eine Benachrichtigung gibt es dafür nicht.
  - Prüfung: standard · Unit-Test · `pulls.test.ts`

## Comments
