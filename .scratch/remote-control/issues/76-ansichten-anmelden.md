---
stage: build
---

# 76: Bereiche melden ihre Ansichten an

**What to build:** Eine neue Ansicht entsteht in ihrem Bereich, ohne den Rahmen oder `PhoneApp.vue` umzubauen.

**Type:** task

**Blocked by:** 75

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 83, 84

## Abnahmekriterien

- [x] `PhoneApp.vue` importiert keine Fachkomponente; die Ansicht zu einem Weg kommt aus dem Register.
  - Prüfung: standard · Unit-Test · tests/unit/renderer/src/phone/
- [x] Komponenten und reine Module liegen je Bereich nach der Ordnerregel der App.
  - Prüfung: review · Ordner und docs/architecture.md
