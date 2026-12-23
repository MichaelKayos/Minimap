---
stage: verify
---

# 14: Agenten mit Dokumentation und Skill unterstützen

**What to build:** Liefere get_docs und einen optional aktivierbaren Skill mit versionierten Beispielen für alle Stufen. Prüfe Beispiele gegen die Schemas und die Aussagen des Skills über dokumentierte Prüffälle.

**Type:** task

**Blocked by:** 13

**Status:** needs-triage

Plan: [Q3, Q79, Q49, Q61, Q67, Q70, E1, Q81](../specs/entscheidungen.md) · [Auftrag 14](../specs/uebergabe.md#auftrag-14) · [MCP und SDK](../specs/vertrag.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] get_docs liefert gezielt Quickstart, Ereignisse, Komponenten, Sicherheit und Beispiele zur Vertragsversion.
- [x] Ein ausdrücklich aktivierter Skill erklärt Auswahl der Stufe, visuelle Qualität und zurückhaltenden Einsatz.
- [x] Ein Beispiel je Stufe läuft mit den dokumentierten Aufrufen. Deaktivierung lässt keine Hooks zurück.
- [x] Der Skill klärt bekannte Fakten vorab, zeigt Folgen und Risiken direkt und verlinkt ausführliche Belege. Einfache Sachfragen bleiben im Gespräch. Drei Beispiele zeigen die passende Form ohne doppelte Textwand.
- [x] Der Skill bietet bei visuellen Vergleichen eine Interaktion an und lässt eine kurze Sachfrage im Gespräch. Dokumentierte Beispiele unterscheiden Benutzerauftrag und automatisches Angebot.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. `get_docs` liefert die Themen gezielt (`tests/unit/shared/interactions/docs/docs.test.ts:53`, `tests/unit/main/interaction-mcp/docs.test.ts:63`); Skill nur eingeschaltet in den MCP-`instructions` (`src/main/adapters/interactions-mcp/server-run.ts:204`, `docs.test.ts:121`) und Abschnitte Stufe/Qualität/Zurückhaltung (`docs.test.ts` shared `:156`); je Stufe läuft das Beispiel mit den dokumentierten Aufrufen (`docs.test.ts` main `:81`); Abschalten hinterlässt keine Datei, keine Hooks, keine Settings (`tests/unit/main/interaction-mcp/launch.test.ts:127`); Regeln und drei Beispiele (Sachfrage, Angebot, Benutzerauftrag) an den Prüffällen (`docs.test.ts` shared `:180`, `:193`). Q98: Die MCP-`instructions` von `minimap-interactions` gelten auch in Terminal-Sessions; dort kommt der Server nach Q96 nur zusätzlich per `--mcp-config`. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
