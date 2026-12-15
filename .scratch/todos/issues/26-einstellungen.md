# 26: Persönliche Ansichten und Planung konfigurieren

**What to build:** Stelle den Einstellungsdialog aus allen sechs Reitern bereit und verdrahte Ansichten, Planung und aufklappbare Details.

**Type:** task

**Blocked by:** 18, 25

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q02, Q05, Q07, Q12, Q13, Q15, Q16, Q18, Q24.

Einstieg über #settings=views, #settings=planning, docs/howto/gespeicherte-einstellung.md. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] Werkseinstellungen aus Q18, alternative Startansicht, Tages- und Wochenmodus, Gruppierung, Tickets bei dir und Detailabschnitte wirken nach Neustart nur in der betroffenen Umgebung. Direkte Ziele haben Vorrang.
- [ ] Budget, Dauer neuer Blöcke und Kalendergrenzen steuern alle betroffenen Ansichten konsistent. Ungültige Endzeit führt zum Feld. Bestehende Termine bleiben unverändert.
- [ ] Bereichswechsel verliert keinen Entwurf. Speichern und Cmd bzw. Strg+Enter übernehmen einmal. Schließen eines geänderten Entwurfs erlaubt Weiterbearbeiten oder Verwerfen. Standardwerte bleiben bis zum Speichern ein Entwurf.
- [ ] Tests prüfen Speicherfehler, unvollständige Altwerte, Reset ohne Todo- oder Spaltenverlust und den Wechsel zwischen zwei Umgebungen.
- [ ] Über alle sechs Reiter denselben Dialog erreichen. Ansichten und Planung sind ohne Inbox konfigurierbar. Die vier Detailbereiche einzeln vorwählen und beim Öffnen eines Haupt-Todos bzw. Schritts anwenden. Spaltenverwaltung folgt in 27, Agenten und Pfadfreigabe in 29.
- [ ] Prüfe Neustart und erneuten Work-Einstieg mit Woche als Start, Liste als Wochenmodus, Uhrzeit als Tagesmodus, Gruppierung nach Kategorie und abgeschaltetem „Tickets bei dir“. Ein expliziter Sprung aus dem Projekt-Board öffnet trotzdem Alle Todos.
- [ ] Zeitbudget am Tag und im Dialog nutzen denselben Wert. Kalendergrenzen sind volle Stunden von 0 bis 24, Ende strikt nach Beginn. Ein neuer Zeitblock nutzt den gewählten Standard, vorhandene Termine bleiben unverändert.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
