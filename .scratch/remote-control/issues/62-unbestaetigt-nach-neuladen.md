# 62: Eine unbestätigte Nachricht übersteht das Neuladen

**What to build:** Nach dem Neuladen steht fest, ob die letzte Nachricht ankam; sie geht nicht doppelt ab.

**Type:** task

**Blocked by:** None

**Status:** needs-triage

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 54

**Anforderungen:** A1

## Anlass

Markt- und Produktreview vom 25.12.2026: Die Kennung eines offenen Auftrags lebt nur im Speicher der Seite (`use-session.ts`, `use-new-session.ts`). iOS lädt die Seite oft neu; der Text steht dann wieder wie ein Entwurf da.

## Abnahmekriterien

- [ ] Nach einem Neuladen mitten im Versand fragt die Seite den Ausgang mit der alten Kennung ab.
  - Prüfung: critical · Komponententest · manual
- [ ] Kam die Nachricht an, ist das Feld leer; sonst steht sie mit „unbestätigt“ da, und erneutes Senden nutzt dieselbe Kennung.
  - Prüfung: critical · Komponententest · manual
- [ ] Gingen Anhänge mit, die das Neuladen nicht überstanden, sagt die Seite es.
  - Prüfung: standard · Komponententest · manual

## Comments
