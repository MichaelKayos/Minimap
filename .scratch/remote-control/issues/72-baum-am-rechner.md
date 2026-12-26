---
stage: verify
---

# 72: Gesprächsbaum am Rechner

**What to build:** Der feste Eintrag „Chat“ entfällt; Zweige und Ursprung führen am Rechner zueinander.

**Type:** task

**Blocked by:** 67

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 70, 78

**Anforderungen:** A1

Vorlage: [Clickdummy](../prototype/gabeln/README.md)

## Abnahmekriterien

- [x] Über den Sessions steht kein Eintrag „Chat“ mehr; der bisherige Hauptchat steht in der Liste.
  - Prüfung: standard · Komponententest · manual
- [x] Im Kopf eines Chats führen seine Zweige und sein Ursprung zueinander.
  - Prüfung: standard · Komponententest · manual

## Comments

- 26.12.2026: Gebaut, unabhängig geprüft und nachgebessert, `Entwurf grün` für `4009281914` ([Lauf 51875529858](https://github.com/MichaelKayos/Minimap/actions/runs/51875529858)).
