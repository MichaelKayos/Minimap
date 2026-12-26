---
stage: build
---

# 75: Kopf, Inhalt und Fuß als Bausteine

**What to build:** Jede Ansicht der Handyseite besteht aus denselben drei Teilen.

**Type:** task

**Blocked by:** 74

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 82

## Abnahmekriterien

- [x] Jede Ansicht nutzt die gemeinsamen Bausteine; nur der Inhalt rollt.
  - Prüfung: standard · Unit-Test · tests/unit/renderer/src/phone/
- [x] Aussehen und Bedienung bleiben gleich.
  - Prüfung: standard · Bildvergleich vorher und nachher · manual
