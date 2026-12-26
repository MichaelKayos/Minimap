---
stage: build
---

# 74: Rahmen der Handyseite, ohne Ruck beim Tippen

**What to build:** Eine Hülle mit festen Regionen; beim Öffnen des Eingabefelds verschiebt sich die Seite nicht.

**Type:** task

**Blocked by:** -

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 80, 81

## Abnahmekriterien

- [x] Der Rahmen zeigt Hinweis, Liste, Ansicht und Navigation und importiert keinen Bereich.
  - Prüfung: standard · Unit-Test · tests/unit/renderer/src/phone/
- [x] Auf iOS steht das Feld schon über der Tastatur, bevor sie aufgeht; kommt keine, ist nach kurzer Zeit alles wie vorher.
  - Prüfung: standard · Unit-Test · VisibleArea.test.ts
- [ ] Am iPhone, in Safari und vom Homescreen, bewegt sich der Kopf beim Öffnen und Schließen der Tastatur nicht.
  - Prüfung: standard · am Gerät · manual
