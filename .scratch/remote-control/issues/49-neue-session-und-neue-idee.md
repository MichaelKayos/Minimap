---
stage: verify
---

# 49: Neue Session unter der Liste, neue Idee mit dem Plus

**What to build:** Unter der Liste der Sessions beginnt die erste Nachricht eine neue Session; das Plus oben rechts beginnt eine Idee.

**Type:** task

**Blocked by:** None

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 47, 48

**Anforderungen:** A1

## Abnahmekriterien

- [x] Unter den Sessions steht ein Eingabefeld; leer ist es eine Zeile, beim Tippen stehen Ort, Rechte und Modell da.
  - Prüfung: standard · Komponententest und Bilder · `NewSession.test.ts`
- [x] Scheitert der Start, bleiben Text und Grund stehen.
  - Prüfung: critical · Komponententest · `NewSession.test.ts`
- [x] Das Plus öffnet „Neue Idee“ mit „Idee mit Draft-PR“; wo das nicht geht, eine neue Session.
  - Prüfung: standard · Komponententest · `Idea.test.ts`
- [x] Ohne das Recht, Sessions zu starten, fehlt das Eingabefeld; das Plus nennt den Weg zu den Rechten.
  - Prüfung: standard · Komponententest und E2E · `NewSession.test.ts`, `session-vom-handy-starten.e2e.mjs`

## Comments

- Vom Nutzer am 25.12.2026: „auf der sessions seite muss auch ein composer bereitstehen um eine neue session zu starten. die row mit dem action button brauchen wir so nicht“.
