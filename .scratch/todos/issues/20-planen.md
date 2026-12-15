# 20: Zeitraum ändern und Vorschläge einplanen

**What to build:** Baue den wiederverwendbaren Planungsdialog und die Vorschlagslogik mit einem bedienbaren Einstieg über die Todo-Details.

**Type:** task

**Blocked by:** 09, 12

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q03, Q04, Q13, Q14, Q24.

Einstieg über #view=day, planDialog, reserve und changePlan. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] Dialog unterstützt ungeplant, Tag, Woche und Monat, Fokus sowie Start und Dauer. Tests prüfen Abbruch, Datenwechsel, Zeitgrenzen und Entfernen der Planung.
- [ ] Vorschläge aus Woche, Monat, früheren Plänen und ungeplanten Einträgen sind dedupliziert. Eine Woche über zwei Monate berücksichtigt beide. Eltern und Quelle unterscheiden gleichnamige Einträge.
- [ ] Übernehmen und Umplanen behalten ID und unabhängige Schritte. Bestätigung nennt Todo und Ziel, Rückgängig stellt vorherige Werte her. Das Ziel ist als navigierbare Zeitraumauswahl verfügbar.
- [ ] Das Panel hat eine eigene begrenzte Scrollfläche. Tests mit langen Listen weisen nach, dass Scrollen im Panel den Plan nicht bewegt.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
