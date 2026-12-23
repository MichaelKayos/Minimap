---
stage: verify
---

# 49: C4-Modell und Sichten validieren

**What to build:** Definiere versionierte C4-Elemente, Grenzen, Beziehungen und sieben Sichttypen als validierte Daten in shared. Nutze das Beispiel architecture als Referenz.

**Type:** task

**Blocked by:** 01, 42

**Status:** needs-triage

Plan: [E10](../specs/entscheidungen.md) · [Zielbild](../specs/gestaltung-c4.md) · [MCP-Kurzformat](../specs/mcp/README.md) · [Auftrag 49](../specs/uebergabe.md#auftrag-49) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang und Prüfung

Überführe Modell und Negativfälle als reine Fachlogik in shared. Keine Render- oder Git-Abhängigkeit. Referenz mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs architecture`. Das Beispiel ist eine Prüfhilfe, keine Laufzeitabhängigkeit.

## Abnahmekriterien

- [x] Alle vier Ebenen und drei ergänzenden Sichten lassen sich aus einem Modell auflösen. Instanzen referenzieren bestehende Systeme oder Container.
- [x] Negative Tests für doppelte IDs, falsche Ebenen, fehlende Technik, Kreis in Eltern, unsichtbare Kantenenden, ungültige Quelle und unvollständiges Deployment.
- [x] Dynamische Schritte dürfen Beziehungen wiederverwenden. Ein fachlicher Zyklus erzeugt einen Hinweis. Ungültige Änderungen lassen das vorige Modell erhalten.
- [x] Ein Roundtrip hält stabile IDs und die Reihenfolge dynamischer Schritte. Testdaten enthalten falschen Geltungsbereich, Instanz ohne referenzierten Container und Kreis in Deployment-Knoten.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: 1 `tests/unit/shared/interactions/c4/resolve.test.ts:12`, `:47` (`src/shared/interactions/c4/resolve.ts:48`). 2 alle Negativfälle aus `fixtures/agent-driven-interactions/c4/architecture.json` in `tests/unit/shared/interactions/c4/rules.test.ts:25`, Vollständigkeit der Regeln `:29`. 3 `rules.test.ts:18`, `:74`, `:89`, `:95`. 4 Roundtrip `resolve.test.ts:78`; das Fixture enthält falschen Geltungsbereich, Instanz ohne Container und Kreis in Deployment-Knoten. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
