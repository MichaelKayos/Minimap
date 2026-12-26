# 25: Eigenen Kalender für langfristige Planung anbieten

**What to build:** Ergänze die Jahresübersicht und den Sprung in Monat, Woche und Tag.

**Type:** task

**Blocked by:** 23, 24

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q05, Q06, Q13, Q14, Q17, Q24.

Einstieg über #view=calendar, miniMonth und yearDetails. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] Beim Einstieg sind zwölf Monate eines Jahres verfügbar. Jahreswahl, Pfeile und Heute aktualisieren Raster und Auswahl. Markierungen und zugängliche Namen spiegeln offene Einträge wider.
- [ ] Wahl eines Monats, einer ISO-Woche oder eines Tages aktualisiert die zugehörige Liste. Neues Todo und Übernahme aus Ungeplant verwenden exakt den gewählten Zeitraum.
- [ ] Öffnen der jeweiligen Detailansicht behält den Zeitraum. Tests prüfen Jahresgrenze, 29. Februar, Verschieben sowie schmale und große Ansicht ohne verlorene Ziele.
- [ ] Monatskopf zählt offene Einträge einschließlich konkretisierter Vorhaben. Markierung an Kalenderwoche und Tag unterscheidet den jeweils direkt zugewiesenen Zeitraum. Prüfe eine Woche, die in zwei Monatsrastern erscheint, ohne doppelte Jahreszählung.
- [ ] Titel öffnet Details, Zeitangabe öffnet Umplanen. Ziehen aus der Auswahl auf Monatsnamen, Kalenderwoche oder Datum sowie die gleichwertige Eingabe ändern dieselbe ID. Beim Wechsel der Jahreszahl ist der erste Tag des gewählten Monats ein gültiger Anker, auch nach einem 29. Februar.
- [ ] Test mit der Auswahl „Februar 2028“: ein Monatsvorhaben und ein Termin am 29. erscheinen gemeinsam, letzterer unter „Bereits verteilt“. Beide sind aus dem Jahreskalender erreichbar. Vor- und Zurückblättern erzeugt keine Kopien.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
