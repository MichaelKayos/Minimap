# 16: Grilling mit geprüfter Übernahme abschließen

**What to build:** Spiele den Abschluss mit einem Test-Agenten bis zur Diff-Vorschau und bestätigten Übernahme in eine temporäre spec.md durch. Prüfe Konflikt und erneuten Versand.

**Type:** task

**Blocked by:** 15

**Status:** needs-triage

Plan: [Q45, Q50, E1, Q81](../specs/entscheidungen.md) · [Auftrag 16](../specs/uebergabe.md#auftrag-16) · [Fachregeln](../specs/fuehrung.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [ ] Ein E2E-Test spielt zwei Runden vom Agenten bis zur Zusammenfassung durch.
- [ ] Ein Diff zeigt die geplante Änderung der Feature-Spezifikation. Abbruch und zwischenzeitliche Dateiänderung verhindern Schreiben.
- [ ] Bestätigen übernimmt die Entscheidung einmal. Wiederholung dupliziert keinen Abschnitt.
- [ ] Die Zusammenfassung trennt Annahmen, Abweichungen und offene Punkte. Nur aktive Antworten werden übermittelt. Ein zweiter Test deckt lokale Folgefragen mit nur einer Abschlussübermittlung ab.

## Comments
