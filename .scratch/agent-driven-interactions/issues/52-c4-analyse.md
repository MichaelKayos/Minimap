---
stage: verify
---

# 52: Architektur prüfen und Befunde übergeben

**What to build:** Verbinde beide Kurztypen mit der Kataloghilfe. Bereite aus einer autorisierten Projektkopie eine belegte Modellsicht vor und übergib gewählte Hinweise als Auftrag.

**Type:** task

**Blocked by:** 24, 31, 46, 48, 51

**Status:** needs-triage

Plan: [E9–10](../specs/entscheidungen.md) · [Zielbild](../specs/gestaltung-c4.md) · [MCP-Kurzformat](../specs/mcp/README.md) · [Auftrag 52](../specs/uebergabe.md#auftrag-52) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang und Prüfung

Nutze die vorhandenen Katalog-, Export- und Berichtspfade. Automatische Analyse im Test nur gegen eine freigegebene lokale Kopie mit vorgegebenen Belegen. Referenz mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs architecture`. Das Beispiel ist eine Prüfhilfe, keine Laufzeitabhängigkeit.

## Abnahmekriterien

- [x] Ein Fixture mit bekannter Revision trennt belegte Elemente, Annahmen und ungeprüfte Pfade. Erreichbarkeit in beiden Richtungen ist kein Laufzeitnachweis.
- [x] Der Nutzer kann Hinweise auswählen, kommentieren und den Auftrag prüfen. Nur bestätigte Befunde mit stabilen IDs und Revision werden übertragen. Kein stiller Ticket- oder Projektzugriff.
- [x] SVG, Modell-JSON und Offline-Bericht sind ohne aktive Zugänge lesbar. Die 13 Basistypen einschließlich style und architecture werden gegen get_docs, Chat und Terminal-Link geprüft, inklusive Fehler- und Abbruchfällen.
- [x] Die Prüfung unterscheidet fehlende und veraltete Belege. Ein Auftrag enthält Revision, Sicht, bestätigte Befunde und Text. Eine erneut empfangene Bestätigung erzeugt keinen zweiten Auftrag.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: 1 `tests/unit/shared/interactions/c4/evidence.test.ts:15` mit Fixture `fixtures/agent-driven-interactions/c4/evidence.json`, `findings.test.ts:80`, `C4Review.test.ts:147` („laut Modell“). 2 `C4Review.test.ts:100-139`, `tests/unit/main/interaction-frame/architecture-order.test.ts:93-163`; kein stiller Ticket- oder Projektzugriff nur strukturell (`architecture-order.ts` hat keinen Datei- oder Ticket-Port). 3 Export `tests/unit/main/interaction-frame/export-architecture.test.ts:59-106`, Namen mit ID daneben (a9e8fcc55, c031cfb5c), gezeigte Sicht im Export (I14, `InteractionExport.test.ts`), 13 Basistypen gegen get_docs, Chat und Terminal-Link (`tests/unit/main/interaction-mcp/quick-base-types.test.ts:118-171`, `tests/unit/renderer/src/interactions/terminal-target-base-types.node.test.ts:39`). 4 fehlend vs. veraltet `findings.test.ts:18`, erneute Bestätigung ohne zweiten Auftrag `architecture-order.test.ts:113`, `:129` (A5, 232956e92). Grenzen: A6 offen, `src/main/ipc/plugins/interactions/index.ts:159` montiert keine freigegebene Projektkopie (`copyOf`), in der App bleiben Belege daher „ungeprüft“; belegt/fehlend/veraltet nur mit Fixture. Rest von A5: `preview().repeated` vergleicht weiter nur mit dem letzten Auftrag (Anzeige, kein zweiter Auftrag). Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
