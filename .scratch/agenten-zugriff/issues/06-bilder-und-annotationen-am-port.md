---
stage: verify
---

# 06: Bildinhalte und Annotationen am MCP-Port

**What to build:** `McpToolReply` bekommt Bilder, `McpToolDescriptor` bekommt `annotations`, und der HTTP-Host und der stdio-Server geben beides nach MCP aus.

**Type:** task

**Blocked by:** 02

**Status:** ready-for-agent

## Abnahmekriterien

- [x] `McpToolReply` hat `images: { mimeType, data }[]` (leer als Vorgabe); der Host schickt sie als `type: "image"` nach dem Textblock.
  - Prüfung: standard · Konformitätstest mit SDK-Client liest Text und Bild · manual
- [x] `McpToolDescriptor` hat `annotations` (`readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`); `tools/list` gibt sie aus; bestehende Server bleiben ohne.
  - Prüfung: standard · Test von `tools/list` für extensions, inbox, app · manual
- [x] Eine Obergrenze je Antwort (Byte) mit Grund `reply-too-large`, statt eine zu große Antwort zu schicken.
  - Prüfung: standard · Test mit übergroßem Bild · manual

## Comments

- 2026-12-21 (Prüfung: Übergabe, Orchestrator): CI grün auf 2f6a7c3f5 ([Lauf 50675038144](https://github.com/MichaelKayos/Minimap/actions/runs/50675038144): Format, Typen, oxlint, ESLint, Unit-Tests mit Coverage, fallow, Build, E2E der betroffenen Specs unter Linux; HEAD b1a039ea1 ändert danach nur die Notiz in Ticket 17); lokal `node tests/e2e/run.mjs --affected=7918934d2` 190/190 bestanden, `npm run quality:change -- --base origin/main` ohne neue Befunde. 06.1 SDK-Client liest Text und Bild: `tests/unit/main/adapters/mcp-http/http-host.test.ts` („schickt Bilder als Inhalt image nach dem Textblock“), stdio `tests/unit/shared/mcp/stdio-server.test.ts`, Reihenfolge `tests/unit/shared/mcp/tool-content.test.ts`. 06.2 `tools/list` mit Hinweisen und ein Server ohne bleibt ohne: `tests/unit/main/adapters/mcp-http/http-host.test.ts`, extensions `tests/unit/main/adapters/extension-tools/http-server.test.ts`, inbox `tests/unit/main/agent-inbox/inbox-http.test.ts`; Hinweise setzt nur das Gesicht der Agenten-API (`tests/unit/main/agent-api/mcp-server.test.ts`). 06.3 `reply-too-large` mit übergroßem Bild in `http-host.test.ts`, `mcp-server.test.ts` und `tests/unit/main/agent-api/view/view-capture.test.ts`. Nichts offen. Von Hand: nichts nötig, „manual“ deckt der Konformitätstest mit dem SDK-Client.
