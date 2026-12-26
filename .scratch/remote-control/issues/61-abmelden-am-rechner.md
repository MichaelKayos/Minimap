# 61: Abmelden entfernt das Gerät auch am Rechner

**What to build:** „Abmelden“ am Handy beendet den Zugang am Rechner, nicht nur im Browser.

**Type:** task

**Blocked by:** None

**Status:** needs-triage

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 63

**Anforderungen:** A1

## Anlass

Zuverlässigkeitsreview vom 25.12.2026: `leave` in `use-connection.ts` löscht nur den Zugang im Browser. Am Rechner bleibt das Gerät mit allen Rechten gekoppelt, und ab 16 Einträgen nimmt er keine neue Kopplung an.

## Abnahmekriterien

- [ ] Nach „Abmelden“ steht das Gerät nicht mehr in der Liste am Rechner, und sein alter Zugang gilt nicht mehr.
  - Prüfung: critical · Unit-Test · manual
- [ ] Ein Gerät kann nur sich selbst abmelden.
  - Prüfung: critical · Unit-Test · manual
- [ ] Antwortet der Rechner nicht, meldet sich der Browser trotzdem ab und sagt, dass der Eintrag am Rechner bleibt.
  - Prüfung: standard · Komponententest · manual

## Comments
