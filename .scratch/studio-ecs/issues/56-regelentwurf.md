---
stage: verify
---

# 56: Tabellenkopien als bearbeitbaren Graphen speichern

**What to build:** Verbinde den vorhandenen Grapheditor mit der geordneten Tabellenkopie. Bearbeite Bedingungen und Reihenfolge im Entwurf. Die eingebaute Fassung und produktive Auswahl bleiben geschützt.

**Type:** task

**Plan:** [Zielarchitektur](../../../docs/adr/0041-deklarative-entscheidungen.md) · [Umsetzungsfolge](../specs/autopilot.md#deklarative-systeme) · [Untersuchung](../research/deklarative-systeme.md)

**Blocked by:** 54, 55

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Tabelle → Graph → Tabelle erhält Zeilen-IDs, Priorität und Rückfall. Position und Zoom ändern die fachliche Revision nicht.
  - Prüfung: critical · Ein reiner Positionswechsel erzeugt keine fachliche Änderung · studio
  - Beleg: test · marking-draft.test.ts und MarkingDraft.test.ts prüfen Reihenfolge und Rückfall. Eine Änderung der Knotenposition erzeugt keine fachliche Bearbeitung. · 68bf09d3b
- [x] Ein Tastaturweg kann zwei Zeilen verschieben, die Auswirkung vergleichen und die Änderung zurücknehmen.
  - Prüfung: critical · Verschieben einer überlappenden Zeile ändert die Probe, Rücknahme stellt sie wieder her · studio
  - Beleg: test · Zwei passende Zeilen wechseln durch Verschieben die Priorität. Rückgängig stellt die vorherige Entscheidung wieder her. Die Schaltflächen sind per Tastatur erreichbar. · 68bf09d3b
- [x] Eine gespeicherte Kopie öffnet mit gleichem Ergebnis. Ein beliebiger Graph erhält keine Ausführungsberechtigung.
  - Prüfung: review · Neuöffnen erhält den Entwurf und lässt die aktive Fassung unangetastet · studio
  - Beleg: test · product-model.test.ts lädt die verschobene Zeile aus dem Projekt erneut. Eine Aktivierung des Entwurfs allein ergibt incompatible. · 68bf09d3b

## Comments

22.12.2026 · Gemeinsame Testwerte für Erklärung und Entwurf in 96fc14885. Der Komponententest in `RuleVariants.test.ts` prüft auch ungültige Werte und Projektwechsel. `npm run check:fast -- a34f3e9a9` bestand mit 4.039 Tests. Beim ersten Electron-Lauf von `regelentwurf.e2e.mjs` war das Startfenster bereits geschlossen („Target page, context or browser has been closed“). Der Test sucht die Felder jetzt im geöffneten Projekt. Einzellauf unter Windows bestanden, einschließlich Speichern und erneutem Öffnen.

[CI für 96fc14885 bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/51019531177). Unter Windows bestanden `npm run check` (28.348 Tests bestanden, 60 übersprungen) und `npm run quality:change -- --base origin/main` ohne neuen Befund. In der ersten Electron-Stufe bestanden 218 von 220 Fällen direkt, darunter der Regelentwurf. Die beiden Fehler „Test timeout of 45000ms exceeded“ beim MCP-Endpunkt und „Terminal-Start gescheitert: Code -1073741510“ beim Neuladen der Shell traten im jeweiligen Einzellauf nicht mehr auf. [Von Hand die gemeinsame Probe prüfen](../research/revisionen-und-regeln.md). Freie Tabellen bleiben auf die Vorschau begrenzt.

22.12.2026 · [CI für 68bf09d3b bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/51003981454). Lokaler Vorlauf mit TS2345 und acht fehlgeschlagenen Tests während der Integration. Im Nachlauf bestanden alle 40 Tests der fünf erneut geprüften Dateien. [Prüfprotokoll und Grenzen](../research/revisionen-und-regeln.md#prüfung-der-integration).

![Gespeicherte Reihenfolge im Graphen](assets/56-regelentwurf-1.png)

22.12.2026 · Die Vorgänger im Plan müssen vor der automatischen Abholung abgenommen sein.
