# 11: Epic, Feature oder Ticket auswählen

**What to build:** Verbinde den Detailentwurf über die Workflow-Lesesicht mit genau einem Ziel.

**Type:** task

**Blocked by:** 08

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q03, Q07, Q09, Q24.

Einstieg über #dialog=link&todo=9, src/shared/workflow/model.ts, src/renderer/src/components/workflow/LinkTicketDialog.vue. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] Suchdialog zeigt Zieltypen, Titel, Ticketnummern und aktuelles Ziel. Nur wählbare Ziele können neu gesetzt werden. Ein Wechsel öffnet die Suche ohne implizites Speichern.
- [ ] Entfernen und Auswahl wirken auf den Entwurf. Abbruch der Suche lässt andere Felder intakt, Speichern übernimmt das Ziel samt letztem Titel.
- [ ] Tests decken fehlende, eingestellte, archivierte und gleichnamige Ziele ab. Eine neue Zuordnung benötigt eine aktive Auswahl. Kein Workflow-Schreibzugriff.
- [ ] Getrennte Treffergruppen für Epics, Features und Tickets. Filter nach Namen und Ticketnummer einschließlich `#`, Pfeilnavigation, Enter und Escape testen. Eingestellte Features sowie erledigte oder archivierte Tickets sind keine neuen Ziele. Bestehende Bezüge bleiben sichtbar.
- [ ] Die Auswahl liefert Typ, Schlüssel und Titel an den Aufrufer zurück. Der Detaildialog übernimmt nur in den Entwurf, auch beim Lösen. Das direkte Zeilenmenü aus 17 darf dagegen die ausdrücklich gewählte Einzeländerung unmittelbar speichern.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
