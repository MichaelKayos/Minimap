---
stage: verify
---

# 34: Branches ohne Pull Request

**What to build:** Unter dem Backlog stehen eingeklappt die Branches, zu denen es keinen Pull Request gibt.

**Type:** task

**Blocked by:** 32

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 30

**Anforderungen:** A6

## Abnahmekriterien

- [x] Die Gruppe nennt je Branch Namen, Alter des letzten Commits und Abstand zu main, die jüngsten zuerst, und beachtet die Projektauswahl.
  - Prüfung: standard · Komponententest · studio
- [x] Branches mit Pull Request (Datensatz oder GitHub), gemergte und main selbst stehen dort nicht.
  - Prüfung: standard · Test mit echtem Git · studio
- [x] Ohne solche Branches fehlt die Gruppe.
  - Prüfung: standard · Komponententest · studio

## Comments

- Gebaut in PR #372.
- Beleg: „Entwurf grün“ für `7296677a7` ([Lauf 51766594171](https://github.com/MichaelKayos/Minimap/actions/runs/51766594171)), mit den betroffenen Unit- und E2E-Tests. `quality:change` lief nicht; Komplexität und CRAP misst erst der volle Lauf.
