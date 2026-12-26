---
stage: verify
---

# 69: Chats und Sessions als eine Ansicht

**What to build:** Unten stehen Chats, Backlog und Einstellungen. Ohne offenen Chat stehen die Sessions da, jeder Baum in einer Zeile.

**Type:** task

**Blocked by:** 67

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 70

**Anforderungen:** A1

Vorlage: [Clickdummy](../prototype/gabeln/README.md)

## Abnahmekriterien

- [x] Drei Ziele in der Navigation; „Zurück“ führt aus dem Chat zur Liste.
  - Prüfung: standard · Komponententest · manual
- [x] Ein Baum ist eine Zeile unter dem Titel seiner Wurzel; sie öffnet den Zweig, der dich am ehesten braucht, und nennt ihn.
  - Prüfung: standard · Komponententest · manual
- [x] Das Eingabefeld darunter beginnt einen eigenen Baum.
  - Prüfung: standard · Komponententest · manual

## Comments

- 26.12.2026: Gebaut, unabhängig geprüft und nachgebessert, `Entwurf grün` für `4009281914` ([Lauf 51875529858](https://github.com/MichaelKayos/Minimap/actions/runs/51875529858)). Von Hand am iPhone noch nicht geprüft.
