# 11: Epic, Feature oder Ticket auswählen

**What to build:** Verbinde den Detailentwurf über die Workflow-Lesesicht mit genau einem Ziel.

**Type:** task

**Blocked by:** 08

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q07, Q09, Q24.

Einstieg über #dialog=link&todo=9, src/shared/workflow/model.ts, src/renderer/src/components/workflow/LinkTicketDialog.vue. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] Suchdialog zeigt Zieltypen, Titel, Ticketnummern und aktuelles Ziel. Nur wählbare Ziele können neu gesetzt werden. Ein Wechsel öffnet die Suche ohne implizites Speichern.
- [ ] Entfernen und Auswahl wirken auf den Entwurf. Abbruch der Suche lässt andere Felder intakt, Speichern übernimmt das Ziel samt letztem Titel.
- [ ] Tests decken fehlende, eingestellte, archivierte und gleichnamige Ziele ab. Ein Rebind benötigt eine aktive Auswahl. Kein Workflow-Schreibzugriff.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
