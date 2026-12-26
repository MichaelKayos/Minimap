---
stage: verify
---

# 45: Vorgaben für neue Chats je Gerät

**What to build:** Unter „Gerät“ stehen Modell, Aufwand, Berechtigungen und Arbeitsordner, mit denen neue Chats auf diesem Gerät beginnen.

**Type:** task

**Blocked by:** None

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 43

**Anforderungen:** A1

## Abnahmekriterien

- [x] Eine Änderung gilt sofort in jedem unberührten Eingabefeld und nach dem Neuladen.
  - Prüfung: standard · Komponententest · `StartDefaults.test.ts`
- [x] Was der Rechner nicht mehr anbietet, weicht seiner Vorgabe; „Alles erlauben“ gilt nur, wenn der Nutzer es hier wählte.
  - Prüfung: critical · Unit-Test · `start-choice.node.test.ts`
- [x] Ohne das Recht, Sessions zu starten, fehlt der Abschnitt.
  - Prüfung: standard · Komponententest · `StartDefaults.test.ts`

## Comments

- Vom Nutzer am 25.12.2026: „unter device möchte ich meine defaults einstellen können für den composer“. Ein laufender Chat behält seine Einstellungen.
