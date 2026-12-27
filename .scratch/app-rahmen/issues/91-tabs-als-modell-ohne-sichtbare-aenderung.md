---
stage: verify
references:
  - .scratch/app-rahmen/specs/tabs.md
  - docs/adr/0049-tabs-im-hauptbereich.md
---

# 91: Tabs als Modell, ohne sichtbare Änderung

**What to build:** Ein reines Modul hält die Tabs eines Fensters (geordnete Liste, vorderer Tab, Art `workspace` / `loose` / `kept`, `View` je Tab), und der View-Store arbeitet über den vorderen Tab. Mit genau einem Tab verhält sich die App wie heute; keine Leiste, keine sichtbare Änderung.

**Type:** task

**Status:** ready-for-agent

## Ausgangslage

Plan: [Tabs im Hauptbereich](../specs/tabs.md), Entscheidungen 1, 3, 5, 15, Abschnitt „Modell“. Heute `Frame{view, parked}` in `main-view.ts` und `stores/view.ts`; `parked` bleibt in diesem Ticket, damit nichts sichtbar ändert. Ereignisse: Tab öffnen, schließen, nach vorn, ersetzen (loser Tab), behalten, verschieben, Inhalt finden (`tabOf(content | viewKey)`).

## Abnahmekriterien

- [x] Modul `frame/tabs.ts` ohne Vue: öffnen, schließen (Platz an den rechten, sonst linken Nachbarn), nach vorn, umordnen, loser Tab ersetzt sich selbst, höchstens ein loser Tab, `tabOf` findet Session, Datei und Seite über alle Tabs
  - Prüfung: review · Unit-Tests decken jede Regel und den Fall „letzter Tab“ ab · manual
- [x] Der View-Store liest und schreibt die `View` des vorderen Tabs; mit einem Tab sind alle bestehenden Unit-Tests und E2E unverändert grün
  - Prüfung: review · keine Test-Anpassung außer Importen · manual
- [x] Schließen des letzten Tabs ergibt die Session-Übersicht im losen Tab (Entscheidung 16)
  - Prüfung: standard · Unit-Test · manual
- [x] `npm run check:fast`, betroffene E2E und `npm run quality:change` grün; CI grün
  - Prüfung: standard · CI grün auf dem Commit · manual

## Comments
- 2026-12-20: Übergabe an den Autopilot.
- 2026-12-22: Gebaut in Welle 1 (Commits d22536bfd, 75ce3db70, f79d17e2d; Merge a880613ee), Prüfung am Ende. Neu: `frame/tabs.ts` (30 Tests), Store schreibt die View des vorderen Tabs (4 Tests), kein bestehender Test geändert; `quality:change` ohne Befund. Volle Typprüfung (vue-tsc) und oxlint liefen lokal aus Speichermangel nicht, kommen aus der CI.
- 2026-12-23: In die Prüfspalte. Gesamtstand 2026-12-23: CI grün auf f58974b25 (Prüfungen 51191213128: Unit-Tests mit Coverage, fallow, ESLint, Typprüfung, Linux-E2E der betroffenen Specs, Probe Entfernen für alle neun Erweiterungen); `npm run quality:change` gegen main ohne neuen Befund; lokal je Welle die Unit-Tests der berührten Ordner und eingeschränkte Typprüfung (der volle `check:fast` passt nicht in den Speicher dieses Rechners), E2E lokal für Job 02, 06, 08, 11. Drei Reviews (Spezifikation, Zusammenspiel, Standards) mit Befunden P0/P1 behoben. Alle Kriterien erfüllt.
