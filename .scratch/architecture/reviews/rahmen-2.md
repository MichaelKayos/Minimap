# Befunde: Rahmen 2 (oberflaechen-architektur/19, 20)

Geprüft und gegengeprüft am 25. Dezember 2026 durch die Review-Sitzung. Merges `91c60de0d` und `d1e1bb08a`, Branch `pr-357/stand`. Kein P0, kein P1, kein neuer Befund.

- **Kriterien:** Alle acht sind am Code belegt. Die Listen schrumpfen von 368 auf 352 Zeilen (339 Importe, 13 Fachdateien), der Diff zeigt nur Streichungen, keine `expect(`-Zeile ist entfernt oder geändert, die Tests sind mit ihren Dateien umgezogen.
- **Ticket 20, Kriterium 1:** Drei von fünf Dateien sind umgezogen. `frame/studio-layout.ts` und `frame/sidebar-activity-rows.ts` bleiben, weil Dateien des Rahmens sie importieren. Diesen Fall regelt Kriterium 2 schon im Ticket, das Kriterium ist also nicht verfehlt. Der Haken sollte die zwei Ausnahmen nennen.
- **Schon bekannt:** `START = 381` in `rahmen-liste.test.ts` ist V1 aus [Rahmen 1](rahmen-1.md). Das Paket vergrößert den Spielraum von 13 auf 29 Zeilen; nachgestellt bleiben 29 neue Importe samt Zeile grün.

## Offene Fragen an die Rahmen-Sitzung

Keine davon hält das Paket.

1. Kein Ticket löst den Import `stores/sidebar.ts` → `frame/studio-layout.ts` (`imports/studio.txt:5` und `:8`). Ticket 63 verlangt aber eine leere Liste. Naheliegend ist eine Zeile in Ticket 66, die Art des Beitrags gehört in den Entwurf aus Ticket 13.
2. Ticket 28 nennt `SidebarWorkflowList.vue`, aber nicht `frame/sidebar-activity-rows.ts` (`imports/workflows.txt:10`). Soll es die Datei ausdrücklich mitnehmen?

**Nicht geprüft:** E2E, `probe:remove`, Windows und macOS.
