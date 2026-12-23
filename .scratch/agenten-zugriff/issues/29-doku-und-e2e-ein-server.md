# 29: Doku und E2E für den einen Server `minimap`

**What to build:** Journeys, Fakes, Tests und Doku, die `minimap-interactions` nennen, gehen auf `minimap` über; ADR 0034 bekommt einen Nachtrag zu `claudeSafeMode`, ADR 0047 wird nach Abnahme „Angenommen“ ([ADR 0047](../../../docs/adr/0047-ein-server-minimap-fuer-agenten-api-und-interaktionen.md)).

**Type:** task

**Blocked by:** 28

**Status:** needs-triage

## Abnahmekriterien

- [ ] Die E2E-Journeys `jobs/02-sehen-wo-ich-gebraucht-werde/eigene-komponente-beantworten.e2e.mjs` und `jobs/03-mit-einer-session-arbeiten/interaktiv-darstellen.e2e.mjs` mit ihren `job.md` laufen über `minimap`; Ersatzkonto `tests/e2e/build/mail-provider.ts` (`MINIMAP_E2E_INTERACTIONS`), `tests/support/interactions-mcp-entry.ts`, `tests/fakes/mcp-agent.ts` und `tests/fakes/codex-app-server.ts` nennen den neuen Server und die neuen Namen.
  - Prüfung: standard · Journeys grün in der CI des Pull Requests · manual
- [ ] Unit-Tests der Interaktionen über den einen Server: `tests/unit/main/ipc/plugins/interactions/parts.{two-sessions,codex}.test.ts`, `tests/unit/main/sessions/new-session.interactions.test.ts`, `tests/unit/main/adapters/claude-native/{interactions,interactions-support,output-servers}.test.ts`, `tests/unit/main/adapters/codex/{interactions,process}.test.ts`, `tests/unit/main/app/mcp-server-mode.test.ts`; Tests unter `tests/unit/main/interaction-mcp/` und `tests/unit/main/adapters/interactions-mcp/` umgezogen oder mit dem Code entfernt; `tests/lint/core-glieder-erlaubt.ts` nachgeführt.
  - Prüfung: standard · Kein Test nennt `minimap-interactions` außer Migrationstests · manual
- [ ] Doku nachgeführt: `docs/architecture.md` (Interaktionsseiten, Agenten-API), `docs/electron-testing.md` („Agent mit MCP-Werkzeugen“), `docs/ereignisse.md`, `docs/howto/neue-kern-erweiterung.md`, `GLOSSARY.md`, `.scratch/agent-driven-interactions/specs/mcp/README.md` mit `quick.mjs`, Dokumentation hinter `get_docs` und Skill.
  - Prüfung: review · Inhalt mit dem Code vergleichen · manual
- [ ] Nachtrag in ADR 0034 (Folgen: `claudeSafeMode` nimmt `minimap` nicht mehr weg; Interaktionen gehen im Server `minimap` auf); Status von ADR 0047 auf „Angenommen“ mit Datum; Q22, Q90 und Q96 in `.scratch/agent-driven-interactions/specs/entscheidungen.md` verweisen auf ADR 0047.
  - Prüfung: review · Inhalt mit ADR 0047 vergleichen · manual

## Comments
