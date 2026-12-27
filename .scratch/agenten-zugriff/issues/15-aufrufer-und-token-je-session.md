---
stage: verify
---

# 15: Aufrufer erkennen: Token je Session und fremde Agenten

**What to build:** Minimap setzt in jede Session, die es startet, `MINIMAP_AGENT_TOKEN` (gebunden an Agent, Session und Umgebung), und das Tor der Agenten-API erkennt daraus den Aufrufer `minimap-agent`; fremde Clients kommen mit einem benannten Client-Token, das der Nutzer mit `minimap auth` erteilt (Q3).

**Type:** task

**Blocked by:** 02, 07

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Token je Session für Terminal-Sessions, Claude nativ und Codex, gebunden an `agentId`, `sessionId` und Umgebung; endet oder wechselt die Session, ist es ungültig (`access-revoked`). → verschoben nach agenten-zugriff/21 (2026-12-22)
  - Prüfung: standard · Test je Anbieter mit Fake-Session · manual
- [ ] Das Mini-Brain ruft das Tor ohne Session als `minimap-agent` mit `agentId`; Freigaben hängen am Agenten und an der Umgebung, alle Sessions des Agenten erben sie. → verschoben nach agenten-zugriff/22 (2026-12-22)
  - Prüfung: standard · Test: Freigabe des Agenten gilt in zwei Sessions, endet mit dem Widerruf in beiden · manual
- [x] Dasselbe Token gilt für CLI, stdio-MCP und HTTP-MCP (Kopfzeile); alle drei ergeben denselben Aufrufer.
  - Prüfung: standard · Test über alle drei Wege · manual
- [x] Benannte Client-Tokens: anlegen (Name, Umgebung), auflisten, widerrufen; gespeichert nur als Hash unter den Nutzerdaten (0600); der Token des Rechners allein ergibt keinen Aufrufer mit Zugriff. Anlegen geht nur in der Oberfläche oder mit Bestätigung dort, nie still aus der CLI.
  - Prüfung: review · Test: widerrufenes Token wird abgewiesen, zwei Clients gleichen Namens bleiben getrennt · manual
- [x] Ein fremder Client reicht sein Client-Token als Kopfzeile `X-Minimap-Client: ${MINIMAP_CLIENT_TOKEN}` neben dem Token des Rechners; die CLI liest `MINIMAP_CLIENT_TOKEN` aus der Umgebung. Der Eintrag in `.mcp.json` bleibt ohne Geheimnis (ADR 0028), nur mit Variablen.
  - Prüfung: standard · Test beider Wege, Format-Test des Eintrags · manual
- [x] Das Token erscheint nie in Protokoll, Überwachung oder Oberfläche, nur gekürzt.
  - Prüfung: standard · Test der Ausgaben · manual

## Comments

- 2026-12-20 (Prüfung: Spec-Review, Kriterium 2): Nur zum Teil erfüllt. Den Aufrufer des Mini-Brains (`minimapAgentCaller`) gibt es, aber im Produkt ruft ihn nichts, bis die Minimap-Agenten gebaut sind (aap/69–71).
- 2026-12-20 (Prüfung: Spec-Review): Verhalten: Das Token einer PTY überlebt `resume` und `clear` innerhalb der PTY; es endet erst mit ihr. Nach 4096 beendeten Tokens antworten die ältesten `no-caller` statt `access-revoked` (`ENDED_KEPT`).
- 2026-12-20 (Prüfung: Integrationsreview P2-7): Turns mit `claude -p` bekommen ihr Token je Session nur noch, wenn sie den Server `minimap` bekommen (`tokensWithServer` in `src/main/app/session-servers.ts`); Hintergrund-Turns (`AppParts.logged`) bekommen keins mehr. Ein vorab erteilter Zugriff deckt so keinen Lauf, der die Agenten-API nicht erreicht. Offen: Ein Turn, dem `--safe-mode` den Server wieder nimmt, hat trotzdem ein Token (agentenwerkzeuge/04 in #115).
- 2026-12-21 (Prüfung: Übergabe, Orchestrator): CI grün auf 2f6a7c3f5 ([Lauf 50675038144](https://github.com/MichaelKayos/Minimap/actions/runs/50675038144): Format, Typen, oxlint, ESLint, Unit-Tests mit Coverage, fallow, Build, E2E der betroffenen Specs unter Linux; HEAD b1a039ea1 ändert danach nur die Notiz in Ticket 17); lokal `node tests/e2e/run.mjs --affected=7918934d2` 190/190 bestanden, `npm run quality:change -- --base origin/main` ohne neue Befunde. 15.3 `tests/unit/main/agent-api/http-host-tokens.test.ts` (HTTP-MCP, stdio-MCP und CLI ergeben denselben Aufrufer), `tests/unit/main/agent-api/door.test.ts`. 15.4 `tests/unit/main/agent-api/callers-client-tokens.test.ts` (widerrufen abgewiesen, zwei gleichen Namens getrennt, nur Hash), Rechte 0600 `tests/unit/main/adapters/app-data/client-token-file.test.ts`, Anlegen nur aus dem Fenster `tests/unit/main/ipc/routes/client-tokens.test.ts`, Rechner-Token allein `tests/unit/main/agent-api/callers.test.ts`. 15.5 `callers.test.ts` („der Eintrag für einen fremden Client trägt nur Variablen“), `tests/unit/main/app/minimap-cli.test.ts` (`MINIMAP_CLIENT_TOKEN`), Kopfzeile `http-host-tokens.test.ts`. 15.6 `callers.test.ts` („weder Token noch Hash in Aufrufer, Liste, Ereignissen, Überwachung und Gründen“), `door.test.ts`. Offen: 15.1, die Turns von Claude nativ bekommen ihr Token je Turn ohne `sessionId` (`withPrintSessionTokens` in `src/main/mcp-endpoint/environment.ts`); Terminal (`agentSession`) und Codex sind an die Session gebunden (`tests/unit/main/agent-api/callers.test.ts`, `tests/unit/main/adapters/codex/process.test.ts`). 15.2, der Test „ein Zugriff des Agenten gilt in zwei Sessions und endet mit dem Widerruf in beiden“ besteht, aber im Produkt ruft nichts `minimapAgentCaller`, bis die Minimap-Agenten gebaut sind (aap/69–71, Spec-Review oben). Darum kein `stage`. Weiter offen aus den Kommentaren oben: Token einer PTY überlebt `resume` und `clear`, Turn mit `--safe-mode` hat ein Token ohne Server.
- 2026-12-21 (Umsetzung, Writer): 15.1 für Claude nativ: Jeder Turn nennt seiner Plattform die Session (`ClaudePrintOptions.agentSession`, wie `agentSession` der PTY), und `withPrintSessionTokens` bindet das Token daran; es endet mit dem Turn, der nächste Turn derselben Session bekommt ein neues, ein altes antwortet `access-revoked`. Die Kennung kennt schon der erste Turn, denn Minimap gibt sie selbst mit `--session-id` vor (`printArgs` in `src/main/adapters/claude-native/request.ts`); aus dem `init` muss sie nicht kommen. Prüfung, Anmeldung und Prüfstart ohne Werkzeuge nennen keine Session und bekommen kein Token mehr. Tests: `tests/unit/main/mcp-endpoint/session-tokens.test.ts`, `tests/unit/main/adapters/claude-native/session-token.test.ts` (neuer Turn und `--resume`).
- 2026-12-22 (Aufteilung, Orchestrator): Kriterium 1 (Token der Claude-Turns ohne `sessionId`) ist ins Folgeticket [21](21-token-der-claude-turns-mit-session-id.md) verschoben; hier bleibt es ungehakt.
- 2026-12-22 (Aufteilung, Orchestrator): Kriterium 2 (Mini-Brain als `minimap-agent`) ist ins Folgeticket [22](22-mini-brain-ruft-das-tor-als-minimap-agent.md) verschoben, das an agents-actors-and-personas/69–71 hängt; hier bleibt es ungehakt.
- 2026-12-22 (Prüfung, Orchestrator): 15.1 abgehakt: gebaut laut Kommentar vom 2026-12-21 (`session-tokens.test.ts`, `session-token.test.ts`), CI grün auf c25b1897c (https://github.com/MichaelKayos/Minimap/actions/runs/51082065132). agenten-zugriff/21 ist damit erledigt (schließt der Nutzer). 15.2 ist nach 22 verschoben. In die Prüfspalte.
