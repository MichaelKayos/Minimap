---
stage: verify
---

# 13: Elemente markieren

**What to build:** Einzel- und Mehrfachauswahl von 1–8 Elementen ohne Seitenaktionen, über CDP-Hit-Test auf der View oder der eingefrorenen Aufnahme, mit Tastaturpfad über eine Elementliste; erfasst den Anker für das Wiederfinden (S6, S11).

**Type:** task

**Blocked by:** 10, 12

**Status:** ready-for-agent

Bezug: [Spec](../spec.md) (S3, S6, S11), [Konzept](../specs/design-studio.md), [Spike 03](../research/spikes/03-webcontentsview-cdp.md) Messung 3, [Spike 05](../research/spikes/05-anker-korpus.md) „Algorithmus“ und „Folgen für Ticket 19“.

## Abnahmekriterien

- [x] Markieren löst keine Klicks, Fokuswechsel oder Navigation der Seite aus: der Treffer kommt aus `DOM.getNodeForLocation` über eine Fläche der App, die Seite bekommt keine Eingabe (E2E mit Zähler in der Seite).
- [x] Erfasst werden Rolle und Name aus `Accessibility.getPartialAXTree` (Name auf 120 Zeichen gekürzt), Test-ID, HTML-`id`, Klassen, bis zu drei semantische Vorfahren mit Rolle, Name und eigenem Schlüssel, Pfad aus drei Vorfahren-Tags, Box in Dokumentkoordinaten und der Layout-Stilsatz; nie `value` oder andere Eingabewerte (Test mit gefülltem Feld).
- [x] Der Anker speichert zusätzlich die Schlüsselliste der Seite (höchstens 200 Werte von `data-testid`) und die kanonische Route (Hash-Route ohne Query, S11).
- [x] Tastaturpfad über benannte Kandidaten; Esc leert, zweites Esc verlässt den Modus, auch wenn der Fokus im Gast liegt (Ereignis `escape`).
- [x] Referenzen einer älteren Dokumentgeneration werden mit `stale-document` abgewiesen; nach Reload oder Navigation auf andere Herkunft wird neu getroffen, nie über die alte `backendNodeId` (E2E).
- [x] Im eingefrorenen Zustand (Dialog offen) trifft der Hit-Test weiter dieselbe Dokumentgeneration wie das Bild.

## Comments

- 2026-12-12: nach Spikes 03–07 überarbeitet und triagiert. Aus Spike 03: Hit-Test ohne Klick der Seite, `value` verwerfen, Dokumentgeneration ist nötig (dieselbe `backendNodeId` bezeichnet nach Prozesswechsel einen anderen Knoten). Aus Spike 05: Felder des Ankers, die Ticket 19 braucht; der Spike hat Rolle und Name aus DOM-Regeln angenähert, hier kommen sie aus dem AX-Baum.
- 2026-12-12: gebaut in Welle 4 (Branch feature/design-studio-13, Commits 78550095, f52a3b69; Merge mit 14), Prüfung am Ende. Markieren friert die Seite ein, Eingaben landen auf einer App-Fläche über dem Bild. Offen: Scrollen während des Markierens nicht möglich, Enter-Kürzel nicht gebaut, describe (10) kann eingebettete Werte in Namen tragen. E2E geschrieben, nicht gelaufen.
- 2026-12-13: zur Prüfung (Übergabe feature/design-studio, Stand nach Merge von main #40 und #43). `npm run check`: 9992 Tests bestanden, 2 Zeitüberschreitungen unter Last (setup.test.ts, lint/typbasiert.test.ts), beide allein grün; Build, Budget und fallow grün. `npm run quality:change -- --base acf3455b`: keine neuen Befunde. E2E fake: 216 bestanden, 1 übersprungen (Canvas-Fall einmal in CI Windows 1/3 rot, lokal grün). E2E real (`--stage=real`): 31/31 vor der Politur. Politur gegen den Clickdummy bei 1280 und 1030 px (ein Primärknopf je Ansicht, Fehler rot, Dialoge einheitlich). Alle Kriterien erfüllt.
