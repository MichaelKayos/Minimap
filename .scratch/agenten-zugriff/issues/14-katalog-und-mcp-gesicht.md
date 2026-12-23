---
stage: verify
---

# 14: Agenten-API: Katalog der Operationen und MCP-Gesicht

**What to build:** Der Katalog `src/shared/agent-api/` (`defineOperation`, `AGENT_API_VERSION`, Gründe, Stufen, Wirkung, `needsApp`) und der daraus abgeleitete MCP-Server `minimap` am Endpunkt (`/mcp/minimap`) und über stdio, zunächst ohne Operationen des Fachs ([Entwurf](../specs/agenten-api.md)).

**Type:** task

**Blocked by:** 02, 06, 07

**Status:** ready-for-agent

## Abnahmekriterien

- [x] `defineOperation` mit Kennung `<bereich>.<verb>`, Anwendungsfall, Valibot-Ein- und -Ausgabe, geschlossenen Gründen, Stufe, Wirkung und `needsApp`; rein, ohne Node und Electron.
  - Prüfung: standard · Typtest und `*.node.test.ts` · manual
- [x] Werkzeuge des Servers `minimap` werden aus dem Katalog abgeleitet: Name (`view_show`), `inputSchema`, `outputSchema`, Annotationen aus der Wirkung; Wert in `structuredContent`, Grund als `isError` mit `{ reason }`.
  - Prüfung: standard · Konformitätstest mit SDK-Client gegen eine Beispiel-Operation · manual
- [x] Ein Register im Hauptprozess (`src/main/agent-api/`) verlangt einen Handler je Operation (Fehler beim Übersetzen) und ruft vor jedem Handler `accessFor` aus 07.
  - Prüfung: standard · Test: Handler läuft nie ohne Zugriff · manual
- [x] `MCP_SERVER_NAMES` enthält `minimap`; der Server ist in der Gruppe „MCP-Server“ abschaltbar wie die anderen; jede Antwort nennt `apiVersion`.
  - Prüfung: standard · Test von `serverOfPath`, Schalter und Fassung · manual
- [x] `docs/architecture.md` („Was wohin gehört“) nennt Katalog, Register und Gesichter; Rezept `docs/howto/` „Neue Operation der Agenten-API“.
  - Prüfung: review · Rezept führt von Katalog bis Test · manual

## Comments

- 2026-12-20 (Qualitätslauf): `serveAgentApiOverStdio` (stdin/stdout-Transport des Servers `minimap`) entfernt, weil kein Programm ihn startete (`fallow`: ungenutzter Export, Klon von `inbox-stdio/transport.ts`). Der SDK-Server `agentApiStdioServer` bleibt und ist im Konformitätstest geprüft. Offen ist, wer ihn über stdio startet: laut Entwurf der Schalter `--minimap-mcp-server=minimap` der App (über `serveMcpOnProcess` mit `processInput`, nicht über `StdioServerTransport` an `process.stdin`), oder `minimap mcp` im SEA-Programm, das workflows/54 verfolgt. Das gehört zu dem Ticket, das den Server startet (wohl 11 oder 12); der Transport kommt dann dort mit Test.
- 2026-12-21 (Prüfung: Übergabe, Orchestrator): CI grün auf 2f6a7c3f5 ([Lauf 50675038144](https://github.com/MichaelKayos/Minimap/actions/runs/50675038144): Format, Typen, oxlint, ESLint, Unit-Tests mit Coverage, fallow, Build, E2E der betroffenen Specs unter Linux; HEAD b1a039ea1 ändert danach nur die Notiz in Ticket 17); lokal `node tests/e2e/run.mjs --affected=7918934d2` 190/190 bestanden, `npm run quality:change -- --base origin/main` ohne neue Befunde. 14.1 `tests/unit/shared/agent-api/define-operation.test.ts` (Typen und Kennungen). 14.2 Konformität mit SDK-Client `tests/unit/main/agent-api/mcp-server.test.ts` (HTTP und stdio), Ableitung `tests/unit/shared/agent-api/mcp-face.test.ts`. 14.3 `tests/unit/main/agent-api/gate.test.ts` („keiner davon ruft den Handler“, „fehlt ein Handler des Katalogs, scheitert das Übersetzen“). 14.4 `serverOfPath` `tests/unit/shared/mcp/endpoint.test.ts`, Schalter `mcpServerMinimap` `tests/unit/main/app/agent-api-parts.test.ts`, Fassung `mcp-server.test.ts`. 14.5 `docs/architecture.md` („Katalog, Register und Gesichter der Agenten-API“), Rezept `docs/howto/neue-operation-der-agenten-api.md` (Katalog bis Tests). Der offene Start über stdio aus dem Qualitätslauf ist mit 11 gebaut (`src/main/adapters/agent-api-stdio/serve.ts`, `--minimap-mcp-server=minimap`, Test `tests/unit/main/adapters/agent-api-stdio/run.test.ts`). Nichts offen.
