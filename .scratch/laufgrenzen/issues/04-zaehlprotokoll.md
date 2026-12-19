# 04: Zählprotokoll der Autopilot-Läufe

**What to build:** Ein Protokoll hält je Umgebung und Woche Summen der Autopilot-Läufe nach Ergebnis und Dauer über der Schwelle, damit das Erfolgsmaß aus [03](03-laufende-zaehlen.md) über mehr als die 50 Läufe des Verlaufs messbar ist.

**Type:** task

**Blocked by:** 03

**Status:** needs-triage

[Spec](../spec.md) · [03](03-laufende-zaehlen.md) · `src/main/autopilot/runs-store.ts`

## Abnahmekriterien

- [ ] Je Umgebung und Kalenderwoche stehen Summen je Ergebniswort und die Zahl der Läufe über der Schwelle (60 Minuten) in den Nutzerdaten, ohne Inhalte, Tickets oder Session-IDs.
  - Prüfung: standard · Unit-Test des Schreibens und Lesens mit Valibot-Schema · manual
- [ ] Ein Lauf zählt genau einmal, auch wenn sein Ende später überschrieben wird (`lateReview`).
  - Prüfung: review · Unit-Test mit nachträglicher Prüfung · manual
- [ ] Das Protokoll hält höchstens 52 Wochen.
  - Prüfung: standard · Unit-Test · manual

## Comments
