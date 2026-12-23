---
stage: verify
---

# 48: Zustände testen und Designregeln übergeben

**What to build:** Ergänze die Stilauswahl um Prüfszenarien, Referenzen, Versionsvergleich und Übergabe eines ausgewählten Stands.

**Type:** task

**Blocked by:** 47, 17, 20

**Status:** needs-triage

Plan: [E9](../specs/entscheidungen.md) · [Zielbild](../specs/gestaltung-c4.md) · [MCP-Kurzformat](../specs/mcp/README.md) · [Auftrag 48](../specs/uebergabe.md#auftrag-48) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang und Prüfung

Nutze feste Viewports, lokal geladene Schriften und den kontrollierten Übergabeweg aus 20. Referenz mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs style`. Das Beispiel ist eine Prüfhilfe, keine Laufzeitabhängigkeit.

## Abnahmekriterien

- [x] Tests prüfen schmale und breite Fläche für Normal-, Leer-, Lade-, Fehlerzustand und lange Texte. Kontrast und Überlauf nennen Messumfang und Grenzen.
- [x] Eine Änderung zeigt die Unterschiede zur Basis und die betroffenen Bereiche. Wiederherstellung erzeugt einen nachvollziehbaren neuen Stand.
- [x] Ein DESIGN.md-Entwurf enthält keine fremden Rechte. Übergabe an Studio oder Projekt erst nach eigener Vorschau und Bestätigung. Abbruch lässt bestehende Dateien unverändert.
- [x] Eine neue Variante darf fixierte Eigenschaften nicht ändern. Ein Test vergleicht den gemerkten Stand vor und nach Rückkehr und prüft den Änderungsentwurf ohne echte Projektdatei.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: 1 `tests/unit/renderer/src/components/interactions/StyleChecks.test.ts:28`, `:53`, `:92`; der echte Überlauf wird nur live gemessen, im Test steht „Nicht gemessen“ als Wort (d3a2ade82). 2 Unterschiede und neuer Stand aus Wiederherstellung (`QuickStyle.history.test.ts:79`, `:98`, `tests/unit/renderer/src/interactions/style-rounds.node.test.ts:59`). 3 DESIGN.md-Entwurf ohne fremde Rechte, Übergabe erst nach Vorschau und Bestätigung, Abbruch schreibt nichts (`tests/unit/main/interaction-frame/style-rules.test.ts:73-170`, `QuickStyle.history.test.ts:208`, `:235`; Abbruchtest 6106c160c). 4 `style-rounds.node.test.ts:26`, `QuickStyle.history.test.ts:119`, `style-rules.test.ts:37` mit `memoryFiles`. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
