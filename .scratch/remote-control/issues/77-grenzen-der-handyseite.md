---
stage: build
---

# 77: Grenzen der Handyseite prüfen

**What to build:** Ein Import des Rahmens in einen Bereich scheitert in der Prüfung.

**Type:** task

**Blocked by:** 76

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 85

## Abnahmekriterien

- [x] fallow meldet Importe aus Rahmen und Aufbau in einen Bereich.
  - Prüfung: standard · `npm run quality:static` · .fallowrc.jsonc
- [x] docs/architecture.md beschreibt Aufbau und Regeln.
  - Prüfung: review · docs/architecture.md
