---
stage: verify
---

# 79: Ein Platz für Senden und Unterbrechen

**What to build:** Im Eingabefeld der Handyseite steht rechts immer genau ein Knopf: Unterbrechen oder Senden.

**Type:** task

**Blocked by:** None

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 86

## Abnahmekriterien

- [x] Im Lauf steht „Unterbrechen“ da, solange niemand im Feld ist oder nichts darin steht; sonst „Senden“ an derselben Stelle.
  - Prüfung: review · Komponententest · tests/unit/renderer/src/phone/components/composer/PhoneComposer.test.ts
- [x] Ein Tipper im Augenblick des Wechsels unterbricht nicht und sendet nichts.
  - Prüfung: review · Komponententest · tests/unit/renderer/src/phone/components/composer/PhoneComposer.test.ts

## Comments

**2026-12-26:** Gebaut, `Entwurf grün` für `dac7fc6196` ([Lauf 51937706664](https://github.com/MichaelKayos/Minimap/actions/runs/51937706664)).
