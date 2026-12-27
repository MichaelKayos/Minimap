---
stage: verify
---

# 02: „n zu prüfen“ am Reiter und Chip „zur Prüfung“ an der Session

**What to build:** Der Reiter „Feature Backlog“ trägt die Zahl der Tickets, die auf Prüfung warten, und Sessions, deren Ticket in einer Prüfspalte steht, tragen den Chip „zur Prüfung“, ohne dass sich ihr Status ändert.

Plan: [Prüfen und Abnehmen](../../verified-delivery/spec.md), [Bereich](../spec.md), Q5, Q18, Q77. [Übergabe und Prüfwege](../../verified-delivery/specs/uebergabe.md).

**Type:** task

**Blocked by:** 01

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Der Reiter zeigt „n zu prüfen“ (Wort und Zahl), nur bei n > 0; die Zahl kommt aus derselben Auswahl wie der Abschnitt aus 01.
- [x] Kachel und Kopf einer Session zeigen „zur Prüfung“ neben dem Chip des Tickets, solange ihr Ticket in einer Prüfspalte steht; der Session-Status bleibt bei seinen vier Wörtern nach Q5.
- [x] Keine Systemmeldung, kein Ton, kein Blinken.
- [x] Unit-Tests für Zahl und Chip; bestehende E2E-Fälle des Session-Rasters bleiben grün.
- [x] Bei „braucht dich“ bleibt diese Meldung vorrangig. Beendete Sessions haben keinen Chip. Tests prüfen beide Kombinationen und den Wegfall der letzten offenen Prüfung.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Nutzerfreigabe. Die Blocker gelten bis zum Abschluss im Hauptordner.
- 2026-12-15 · bd671d4b2 · gebaut in Welle 8, Prüfung am Ende.
- 2026-12-15 · PR #68, Stand `072bc280f` · `npm run check` und `npm run quality:change -- --base origin/main` bestanden. E2E mit simulierten Anbietern bestanden (259 Fälle, einer übersprungen). [Prüfprotokoll, frühere Fehler und manuelle Prüfung](../../verified-delivery/specs/umsetzung.md).
- 2026-12-15 · Die App übernimmt die kontextabhängige Ticketliste. Live im Beispielordner bei 1030 und 1280 Pixeln geprüft. Beim Wechsel bleiben der pausierte Prüfpunkt und die aufgeklappten Features erhalten.
