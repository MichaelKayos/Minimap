---
stage: verify
---

# 47: Stilrichtungen vergleichen und kombinieren

**What to build:** Rendere style mit identischen Beispieldaten, stabilen Richtungs-IDs und unabhängigen Entwürfen je Variante.

**Type:** task

**Blocked by:** 36, 42

**Status:** needs-triage

Plan: [E9](../specs/entscheidungen.md) · [Zielbild](../specs/gestaltung-c4.md) · [MCP-Kurzformat](../specs/mcp/README.md) · [Auftrag 47](../specs/uebergabe.md#auftrag-47) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang und Prüfung

Nur benannte Optionen und lokale Beispieldaten verwenden. Die Wahl ist eine Stilpräferenz ohne Schreibrechte. Referenz mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs style`. Das Beispiel ist eine Prüfhilfe, keine Laufzeitabhängigkeit.

## Abnahmekriterien

- [x] Drei Richtungen unterscheiden sich bei gleichem Inhalt in Aufbau, Farbwelt, Schrift und Abständen. Tastatur und schmale Ansicht bleiben nutzbar.
- [x] Fixierte Eigenschaften bleiben bei Richtungswechsel und neuem Vorschlag erhalten. Gemerkter Stand und aktueller Entwurf lassen sich vergleichen.
- [x] Keine Übermittlung beim Wechsel. Die Vorschau zeigt gewählte Eigenschaften, Fixierungen und den Bezug des Kommentars vor dem Senden.
- [x] Ein Test fixiert die Farbwelt, wechselt die Richtung, prüft die unveränderte Farbe und löst die Fixierung. Die Nachricht enthält keine CSS- oder Skriptausführung.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: 1 drei Richtungen unterscheiden sich, schmale Ansicht (`tests/unit/renderer/src/components/interactions/QuickStyle.test.ts:66`, `:195`, `:206`; Tastatur nur strukturell über native Bedienelemente, `:182`). 2 Fixierungen bei Richtungswechsel und neuem Vorschlag (`QuickStyle.test.ts:102`, `QuickStyle.history.test.ts:98`, `:141`), Vergleich `QuickStyle.test.ts:125`. 3 kein Versand beim Wechsel, Vorschau mit Bezug auch ohne Kommentar (`QuickStyle.test.ts:79`, `:138`, `:223`; A16 in e53371a2f). 4 `tests/unit/renderer/src/interactions/style-view.node.test.ts:37-69`, `tests/unit/shared/interactions/quick/style.test.ts:67`. Grenze: „schmal“ ist die Vorschaubreite 320 px, happy-dom misst kein Layout. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
