---
stage: verify
---

# 30: Antworten der Agenten-API mit Einzelheit, Abbruch und eigener Wartezeit

**What to build:** Eine Ablehnung der Agenten-API nennt neben dem Grund, was zu korrigieren ist; ein Aufruf lässt sich abbrechen, und eine Operation nennt ihre längste Wartezeit. Voraussetzung für 26 ([ADR 0047](../../../docs/adr/0047-ein-server-minimap-fuer-agenten-api-und-interaktionen.md)).

**Type:** task

**Status:** ready-for-agent

Aus der Architekturprüfung vom 2026-12-23: `minimap-interactions` antwortet heute mit `path`, `rule`, `check` und Verweis auf die Doku (`src/shared/interactions/reasons.ts:86-92`), die Hülle der Agenten-API nur mit `reason` (`src/shared/agent-api/mcp-face.ts:40-50,96-98`). Ohne diese Angaben könnte ein Agent eine abgelehnte Seite nicht gezielt korrigieren.

## Abnahmekriterien

- [x] Eine Ablehnung trägt wahlweise `detail` mit geschlossener Form (`path`, `rule`, `check`, `docs`); Tor, Hülle, Tür, MCP und CLI reichen es durch, eine ältere Gegenseite ohne `detail` bleibt lesbar.
  - Prüfung: standard · Unit-Test je Weg, Verträglichkeit in beide Richtungen · manual
  - Beleg: test · `refusal-detail.test.ts` (Hülle, Tür, MCP, CLI, Fassung 1.1 in beide Richtungen), `gate.test.ts` (Handler und Ziel, ohne Zugriff keine Einzelheit), `mcp-server.test.ts` (Client des SDK prüft das `outputSchema`): bestanden · 42e053acd
- [x] Der Handler bekommt ein `AbortSignal`; schließt der Client die Verbindung zur Tür, bricht der Aufruf ab.
  - Prüfung: standard · Test über `memoryAgentDoor` · manual
  - Beleg: test · `door.test.ts` über `memoryAgentDoor`, Konformitätssuite der Tür auch mit echter Pipe, `run.test.ts` (stdio) und `mcp-server.test.ts` (HTTP) mit `notifications/cancelled`: bestanden; ohne Abbruch beim Schließen 4 Fälle rot · 42e053acd
- [x] Eine Operation nennt ihre längste Wartezeit; der Client der Tür wartet länger als sie. Heute sind beide 30 s (`src/main/adapters/agent-api-door/client.ts:19`, `src/shared/interactions/interaction.ts:39`), eine volle Wartezeit kann als `no-answer` enden.
  - Prüfung: standard · Test mit voller Wartezeit · manual
  - Beleg: test · `door.test.ts` (volle 30 s mit gestellter Uhr), Adapter mit kurzer Frist: bestanden; ohne die Wartezeit in der Frist 3 Fälle rot · 42e053acd
- [x] Eine Operation kann ein eigenes veröffentlichtes Eingabeschema nennen (für `content`, heute `src/main/adapters/interactions-mcp/tools.ts:80-104`); geprüft wird immer mit dem Valibot-Schema.
  - Prüfung: standard · Unit-Test von `tools/list` · manual
  - Beleg: test · `mcp-face.test.ts` (`tools/list`), `door.test.ts` (geprüft wird mit Valibot): bestanden · 42e053acd

## Comments

2026-12-24 (Umsetzung, Claude): Gebaut in 42e053acd. Lokal belegt mit den berührten Testdateien und `npm run typecheck`; CI und E2E stehen noch aus.

- Fassung der API ist jetzt 1.2. `detail` ist wahlweise; ein Feld, das die lesende Seite nicht kennt, fällt weg, der Grund bleibt. Bei `invalid-input` nennt das Tor `path` und `rule` selbst.
- Der Client öffnet weiter je Aufruf eine Verbindung, und Schließen ist der Abbruch (Vorschlag aus 23). Die Tür nimmt zusätzlich `id` und `cancel` für mehrere Aufrufe auf einer Verbindung an. Kein Client nutzt das heute.
- `longestWaitMs` und `publishedInput` nennt noch keine Operation des Katalogs; sie kommen mit 26.
