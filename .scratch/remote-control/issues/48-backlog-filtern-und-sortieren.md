---
stage: verify
---

# 48: Backlog filtern und sortieren

**What to build:** Über dem Backlog stehen Sortierung und Filter nach Projekt, Status, Stufe und CI; die Zeilen sind aufgebaut wie in der GitHub-App.

**Type:** task

**Blocked by:** None

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 46

**Anforderungen:** A1

## Abnahmekriterien

- [x] Filter gelten zusammen und nennen nur, was vorkommt; ein Tipp setzt sie zurück.
  - Prüfung: standard · Unit- und Komponententest · `pull-list.node.test.ts`, `Pulls.test.ts`
- [x] Ohne andere Sortierung steht, was dich braucht, oben; sonst ist es eine Liste, und die Zeile nennt den Status.
  - Prüfung: standard · Komponententest · `Pulls.test.ts`
- [x] Filter und Sortierung überleben den Weg in einen Pull Request und in einen anderen Reiter.
  - Prüfung: standard · Komponententest · `Pulls.test.ts`

## Comments

- Vom Nutzer am 25.12.2026: „The backlog should be like the github ios pull-request page, with filters and sorting.“
