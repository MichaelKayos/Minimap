---
stage: verify
---

# 41: Codex-Adapter gegen einen simulierten Provider prüfen

**What to build:** Prüfe am Codex-Adapter die Aushandlung des gemeinsamen Vertrags mit lokalem Provider-Double. Belasse die reale Fähigkeit bis zum Nachweis aus 25 deaktiviert.

**Type:** task

**Blocked by:** 20, 22

**Status:** needs-triage

Plan: [Q6, Q73–74, Q81](../specs/entscheidungen.md) · [Auftrag 41](../specs/uebergabe.md#auftrag-41) · [MCP und SDK](../specs/vertrag.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] Quick und Custom durchlaufen die Teststrecke. Der Adapter meldet eine fehlende Fähigkeit ohne wirkungslose Aktion.
- [x] Ein Test belegt den Abrufweg ohne Push und den Ausschluss eines zweiten Schreibers.
- [x] SDK, Katalog und Vertrag bestehen unabhängig von Electron getestete Beispiele. Ohne Provider bleiben lokale Seiten nutzbar.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: 1 `src/main/adapters/codex/interactions.ts` (config des Threads, Status, Grant je Instanz), `tests/unit/main/ipc/plugins/interactions/parts.codex.test.ts` („durchläuft die Teststrecke“ für Quick und Custom gegen `tests/fakes/codex-app-server.ts`), fehlende Fähigkeit ohne Menüpunkt (`NativeChat.interactions.test.ts`, `native-composer.node.test.ts`); 2 `parts.codex.test.ts` („ohne Push: die Antwort wartet gespeichert“, „ein zweiter Schreiber … bekommt weder Thread noch Grant“); 3 `tests/lint/interaktionen-eigenstaendig.test.ts` (Importgraph nur `src/shared` und Valibot), lokale Seiten ohne Provider nutzbar (`parts.codex.test.ts`). Die reale Fähigkeit bleibt aus: die echte Erkennung setzt `interactions` nie, der Katalog steht auf `unsupported` (`tests/unit/main/adapters/codex/interactions.test.ts`). Ein autorisierter Lauf mit echtem Codex-Konto braucht eine Person und steht in 25 und [68](68-codex-echtes-konto.md). Keine Kriterien dieses Tickets offen. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
