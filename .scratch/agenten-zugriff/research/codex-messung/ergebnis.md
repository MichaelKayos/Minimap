# Messung Codex 0.175.0 mit dem Server `minimap` (2026-12-20, Windows 11)

Aufbau: `codex app-server --listen stdio://`, angesteuert wie in `src/main/adapters/codex/process.ts`. Gesetzt sind `-c mcp_servers.minimap.command|args|env_vars` (env_vars = `MINIMAP_AGENT_TOKEN`, `MINIMAP_AGENT_DOOR`), `thread/start` und `turn/start` mit `approvalPolicy`, sandbox read-only. An Stelle von `minimap` antwortet ein Probe-Server über stdio. Er hat zwei Werkzeuge:
- `probe_read`: `readOnlyHint: true`, gibt Text und PNG zurück;
- `probe_write`: `readOnlyHint: false`, `destructiveHint: true`.

Die Skripte `server.mjs` und `drive.mjs` liegen neben dieser Datei (`CODEX_JS` nennt `codex.js` des Pakets `@openai/codex`). Gemessen wurde mit dem eigenen Codex-Login (eigene `CODEX_HOME` wie in Minimap nicht nachgestellt).

| Frage | Ergebnis |
| --- | --- |
| **11.3** `env_vars` an den stdio-Server | Beide Variablen kommen an (`token=present(len 44) door=present`). Die Werte stehen in keinem Argument. |
| **11.3** MCP-Werkzeug unter `approvalPolicy: never` | `probe_read` (readOnly) läuft ohne Rückfrage. `probe_write` scheitert mit „MCP tool call requires approval, but approval policy is never“. |
| **08.4** Rückfrage für `readOnlyHint` | `never`: keine. `untrusted` (Minimaps Modus mit Freigaben): keine für `probe_read`. Für `probe_write` kommt die Server-Anfrage `mcpServer/elicitation/request` (`_meta.codex_approval_kind: mcp_tool_call`, `persist: [session, always]`). Ein zusätzliches `default_tools_approval_mode="writes"` am Server ändert nichts Messbares. |
| **09.7** Bild beim Modell | Kommt an, das Modell beschreibt Farben und Lage richtig (64×64 und 1568×980). Das Element `mcpToolCall` trägt `result.content` mit `text` und `image`. |
| **09.7** Kosten des Bildes | 64×64: etwa +225 Eingabe-Tokens. 1568×980 (Obergrenze): etwa +2100 Eingabe-Tokens (18304 → 20422). Nichts abgeschnitten. |

Folgen:
- Alle Operationen von Anwendungsfall 1 haben die Wirkung `read`, also `readOnlyHint: true` (`src/shared/agent-api/mcp-face.ts:37`). Sie laufen in beiden Modi von Minimap ohne Rückfrage.
- Für ticket 10 (Steuern, Wirkung `navigate`, `readOnlyHint: false`) gilt: Unter `never` scheitert jeder Aufruf. Unter `untrusted` fragt Codex mit `mcpServer/elicitation/request`, und der Codex-Adapter beantwortet diese Anfrage heute nicht (kein Treffer für „elicitation“ in `src/`). Ticket 10 braucht entweder eine Antwort auf diese Anfrage oder `default_tools_approval_mode`/`approval_mode` je Werkzeug in der Konfiguration (noch nicht gemessen).

## Nachtrag 2026-12-25: `probe_navigate` (agenten-zugriff/10)

Codex 0.175.0, `gpt-6-luna`, Windows 11, eigener Login, flüchtige Threads, Sandbox read-only. Das Werkzeug trägt die Hinweise von `open_view`: `destructiveHint: false`, `idempotentHint: true`, `openWorldHint: false`, kein `readOnlyHint`. Aufruf: `PROBE_PROMPT=navigate PROBE_MODEL=gpt-6-luna node drive.mjs <never|untrusted> <label> [extra]`, je Fall ein Lauf.

| `default_tools_approval_mode` | `never` | `untrusted` |
| --- | --- | --- |
| nicht gesetzt | läuft, keine Rückfrage | läuft, keine Rückfrage |
| `writes` | scheitert: „MCP tool call requires approval, but approval policy is never“ | **fragt** mit `mcpServer/elicitation/request` (`codex_approval_kind: mcp_tool_call`), läuft nach der Zusage |
| `approve` (so setzt es Minimap im eigenen Chat) | läuft, keine Rückfrage | läuft, keine Rückfrage |

Der Satz oben „Unter `never` scheitert jeder Aufruf“ gilt damit nur für `probe_write` (`destructiveHint: true`) oder mit `writes`: Ohne `readOnlyHint`, aber mit `destructiveHint: false` läuft der Aufruf.

# Messung Claude Code 2.1.353 (2026-12-21, Windows 11)

Aufbau: `claude -p` in einem leeren Ordner mit `--setting-sources ""`, `--mcp-config` (Server `minimap` = Probe-Server über stdio, `env` mit `${MINIMAP_AGENT_TOKEN:-}` und `${MINIMAP_AGENT_DOOR:-}`), `--strict-mcp-config`, `--allowedTools 'mcp__minimap__*'`, `--output-format stream-json`. Einmal mit `--safe-mode` (wie `isolated` in `src/main/adapters/claude-native/access.ts`), einmal ohne. Eigener Login.

| Frage | mit `--safe-mode` | ohne `--safe-mode` |
| --- | --- | --- |
| Server aus `--mcp-config` (**11.2**) | fehlt: `mcp_servers: []`, keine Werkzeuge `mcp__minimap__*` | `minimap` `connected`, `probe_read` und `probe_write` da |
| `${VAR:-}` in `env` (**11.3**) | – | erweitert: `token=present(len 44) door=present` |
| Bild im Ergebnis beim Modell (**09.7**) | – | kommt an, als `image` mit `base64`; das Modell beschreibt Farben und Lage richtig (64×64 und 1568×980) |
| Kosten des Bildes | – | 1568×980 gegen 64×64: etwa +1900 Eingabe-Tokens (Summe aus Eingabe, Cache-Lesen und Cache-Anlegen; grob, Verlauf mit zwei Turns) |
| `CLAUDE.md` im Ordner | nicht geladen | nicht geladen (`--setting-sources ""`) |
| Skills, Plugins | 25 Skills, 8 Plugins, alle eingebaut | gleich |
| Agenten | 6 eingebaute | 7 eingebaute (`statusline-setup` mehr) |

Folge für 11.2 und agentenwerkzeuge/04 (#115): Mit `--safe-mode` bekommt Claude nativ den Server `minimap` nie. Ohne `--safe-mode`, aber mit `--setting-sources ""` und `--strict-mcp-config`, laden in dieser Messung weder `CLAUDE.md` noch Skills, Plugins oder Hooks des Nutzers; nur der Server aus `--mcp-config` kommt dazu. Nicht gemessen: Erweiterungen, die nicht über Einstellungen kommen (etwa Dateien unter `~/.claude/commands`, `~/.claude/agents` des Nutzers; in diesem Profil gibt es keine), und verwaltete Richtlinien (gelten in beiden Modi).
