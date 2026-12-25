# 14: Sammelabnahme je Bereich

**What to build:** Gebaute Tickets eines Bereichs lassen sich mit einer Antwort abnehmen. `npm run ueberblick -- abnahme <bereich>` zeigt, welche dafür infrage kommen und welche einzeln geprüft werden müssen.

**Type:** task

**Status:** needs-triage

**Blocked by:** 10

**Anforderungen:** A1

Plan: [Überblick behalten](../specs/ueberblick-behalten.md), Entscheidung 19

## Abnahmekriterien

- [ ] Das Kommando nennt die Tickets der Prüfspalte, deren Kriterien alle abgehakt sind und deren Code auf `main` liegt, und liest nur.
- [ ] Getrennt davon stehen die Ausnahmen mit Grund: offene Kriterien, keine Kriterien, Code nicht auf `main`, ein Urteil „zurückgeben“.
- [ ] Ein Ticket, das nach dem 24.12.2026 in die Prüfspalte kam, braucht zusätzlich eine Belegzeile.
- [ ] Nach einem ausdrücklichen Ja schließt der Skill genau die gezeigte Liste und vermerkt in jedem Ticket Tag und GitHub-Konto.

## Offene Fragen

- Woran erkennt das Kommando bei Tickets ohne Belegzeile, dass ihr Code auf `main` liegt?
