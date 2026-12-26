---
stage: verify
---

# 44: Freigabe in einer Zeile

**What to build:** Eine Freigabe zeigt „Ablehnen“ und „Einmal erlauben“; was mehr erlaubt, steht am Pfeil daneben. Am Handy und am Rechner gleich.

**Type:** task

**Blocked by:** None

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 42

**Anforderungen:** A1

## Abnahmekriterien

- [x] Auch bei 320 px Breite stehen die Knöpfe in einer Zeile.
  - Prüfung: review · Bild · Handyseite bei 320 × 568
- [x] „Für diese Session erlauben“ und „Alles erlauben“ stehen am Pfeil, nur wo die Anfrage sie kennt.
  - Prüfung: standard · Komponententest · `PhoneApp.test.ts`, `NativeDecision.test.ts`
- [x] Am Handy fragt „Alles erlauben“ weiter einmal nach, und der erste Augenblick nimmt nichts an.
  - Prüfung: critical · Komponententest · `PhoneApp.test.ts`

## Comments

- Vom Nutzer am 25.12.2026: „Es muss eleganter werden, es bricht auch komisch um und sieht kaputt aus.“
