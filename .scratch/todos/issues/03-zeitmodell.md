# 03: Lokale Planungszeiträume und Zeitblöcke

**What to build:** Erweitere das Modell um lokale Tages-, Wochen- und Monatswerte und reine Projektionen für Zeiträume.

**Type:** task

**Blocked by:** 02

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q03, Q13, Q18, Q24.

Einstieg über src/shared, fixtures/todos.

## Abnahmekriterien

- [ ] Ungeplant, einzelner Tag, Montag einer ISO-Woche und Monat schließen einander aus. Verschieben ersetzt den Zeitraum unter derselben ID.
- [ ] Startzeit, optionale Dauer, konfigurierter Standard und Mitternachtsgrenze folgen Q13. Wechsel weg vom Tag entfernt die Uhrzeit.
- [ ] Tests decken 28.12.2026 bis 03.01.2027, Februar 2028, beide Zeitumstellungen, überlappende Intervalle, fehlende Schätzungen und unabhängige Schritte ab.
- [ ] Prüfwerte für lokale Uhrzeiten: 23:30 plus 30 Minuten ist zulässig, plus 35 Minuten wird abgewiesen. Bei aneinanderstoßenden Blöcken liegt kein Konflikt vor. 09–11 Uhr plus 10–12 Uhr ergeben vier geplante Stunden und eine Überschneidung.
- [ ] Bei einem Wechsel von Tag zu Tag bleiben Uhrzeit und Dauer erhalten, sofern kein neuer Zeitpunkt gewählt wurde. Beim Wechsel zu Woche, Monat oder ungeplant entfällt nur die Startzeit. Der Wochenbeginn 28.12.2026 gehört zur KW 53 und zur Monatszählung Dezember.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
