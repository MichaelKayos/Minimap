# 26: Persönliche Ansichten und Planung konfigurieren

**What to build:** Stelle den Einstellungsdialog aus allen sechs Reitern bereit und verdrahte Ansichten, Planung und aufklappbare Details.

**Type:** task

**Blocked by:** 18, 25

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q02, Q05, Q12, Q13, Q15, Q16, Q18, Q24.

Einstieg über #settings=views, #settings=planning, docs/howto/gespeicherte-einstellung.md. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] Werkseinstellungen aus Q18, alternative Startansicht, Tages- und Wochenmodus, Gruppierung, Tickets bei dir und Detailabschnitte wirken nach Neustart nur in der betroffenen Umgebung. Direkte Ziele haben Vorrang.
- [ ] Budget, Dauer neuer Blöcke und Kalendergrenzen steuern alle betroffenen Ansichten konsistent. Ungültige Endzeit führt zum Feld. Bestehende Termine bleiben unverändert.
- [ ] Bereichswechsel verliert keinen Entwurf. Speichern und Cmd bzw. Strg+Enter übernehmen einmal. Schließen eines geänderten Entwurfs erlaubt Weiterbearbeiten oder Verwerfen. Standardwerte bleiben bis zum Speichern ein Entwurf.
- [ ] Tests prüfen Speicherfehler, unvollständige Altwerte, Reset ohne Todo- oder Spaltenverlust und den Wechsel zwischen zwei Umgebungen.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
