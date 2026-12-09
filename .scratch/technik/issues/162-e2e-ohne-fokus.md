# 162: E2E nimmt dem Entwickler nicht den Fokus

**What to build:** Die Fenster der E2E-Läufe erscheinen nicht auf dem Bildschirm des Entwicklers und nehmen ihm nicht den Fokus; unter Linux läuft `npm run test:e2e` ohne sichtbares Fenster.

**Type:** task

**Blocked by:** codebase-quality/71

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 0.8. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 8.3. **Was:** Prüfen, ob die Fenster der E2E-Läufe auf dem Bildschirm des Entwicklers erscheinen und den Fokus nehmen; wenn ja, unter Linux über `xvfb` (der Läufer kann es schon) und sonst ohne Aktivieren starten, soweit die Fälle das zulassen.

## Abnahmekriterien

- [ ] Im Ticket steht je System, was heute geschieht; unter Linux läuft `npm run test:e2e` ohne sichtbares Fenster.

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 0.
