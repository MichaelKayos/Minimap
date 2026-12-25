# Paket main-333: Abgleich des App-Rahmens mit `main` (#333, #378)

Geprüft und gegengeprüft am 25. Dezember 2026 auf `63015f428` (Merge von `ddaeddabf` auf `a32b6cfaa`, Branch `pr-357/main-333`, noch nicht in `pr-357/stand`). **Kein P0, kein P1.** Der Merge ist vollständig: Von den Dateien, die `main` änderte, weichen nur fünf ab, alle erklärt. Keine Datei, die der Rahmen verschoben hat, hat `main` am alten Ort geändert.

- **R-A1:** 370 Zeilen, eine mehr. Der Nutzer hat sie einmalig erlaubt (Entscheidung 80, „ist ok“ am 25. Dezember 2026, 11:56 UTC, in der Rahmen-Sitzung nachgelesen).
- **R-A17:** 498 Zeilen; sieben neue Importeure aus `main` werden nur gemeldet, wie bis Ticket 25 vorgesehen.
- **R-A21:** 155 entfernte `expect(`-Zeilen gegenüber `main`, alle mit wortgleichem Gegenstück in der umgezogenen Datei.
- **Lokale Prüfungen durch mich:** stehen noch aus.

## MAIN333-1. P2 · Ticket 21 nennt die Streichung nur im Kommentar, und sein Umfang löst den Import nicht

**Stelle:** `.scratch/oberflaechen-architektur/issues/21-ansichtsregister-und-views.md:37`; Entscheidung 80; Ticket 62

**Befund:** Die Zeile hängt am Behälter `autopilotTemplates` in `frame/plugin-slots.ts`. Das ist keine Ansicht, sondern ein Beitrag nach Maß, und den löst erst Ticket 62. Kein Kriterium von Ticket 21 nennt die Zeile oder `LINES`; es kann also fertig sein, und die Zeile bleibt.

**Vorschlag:** In Ticket 21 ein Kriterium ergänzen („Zeile gestrichen, `LINES` 369“) samt Weg für `autopilotTemplates`. Gehört die Streichung nach Ticket 62, entscheidet das der Nutzer, denn Entscheidung 80 nennt Ticket 21.

## MAIN333-2. P2 · Zwei neue Behälter nach Maß fehlen in Plan und Tickets

**Stelle:** `specs/app-rahmen-als-huelle.md:18, 53, 99`; Tickets 13 und 62

**Befund:** `autopilotTemplates` und `autopilotStack` liest nur der Bereich Workflows, der Rahmen reicht sie durch. Damit sind es 27 statt 25 Arten und 13 statt 11 nach Maß.

**Vorschlag:** Zahlen und Liste im Plan und in den Tickets 13 und 62 nachführen.

## MAIN333-3. P2 · Kein Test deckt `isHalted` in der Seitenleiste

**Stelle:** `src/renderer/src/stores/workflow-runs.ts:58`; `src/renderer/src/components/frame/SidebarWorkflowList.vue:52`

**Befund:** Nachgestellt: Gibt `isHalted` immer `false` zurück, bleiben 522 passende Tests grün; in der Seitenleiste stünde „Pausiert“ statt „Angehalten“. Die Lücke bestand auf `main`, der Merge hat die Stelle aber umgebaut.

**Vorschlag:** In `SidePanel.activity.test.ts` einen Lauf mit `halt` („Angehalten“) und einen ohne („Pausiert“) ergänzen.

## Nachprüfung (25. Dezember 2026)

Stand `e4616fe17`. MAIN333-1: Die Streichung ist Kriterium von Ticket 21, der offene Weg steht dort. MAIN333-3: Mit `isHalted` immer `false` wird der neue Fall rot. MAIN333-2 ist offen. Der Merge mit `cda558bca` hatte nur in den Kommentaren der Tickets 17 und 18 Konflikte, beide Seiten stehen drin.
