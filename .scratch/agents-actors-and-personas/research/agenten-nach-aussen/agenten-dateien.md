# Agenten-Dateien der Werkzeuge

Stand 20. Dezember 2026, aus den offiziellen Seiten der Werkzeuge. Unbestätigtes ist markiert.

| Werkzeug | Projekt / Nutzer | Format | Pflicht | Rechte | Modell | MCP | Aufruf | Liest fremde Ordner |
|---|---|---|---|---|---|---|---|---|
| Claude Code | `.claude/agents/` / `~/.claude/agents/` (rekursiv) | `.md` mit YAML-Frontmatter, Text ist der Systemprompt | `name`, `description` | `tools`, `disallowedTools`, `permissionMode` | `model` | `mcpServers` | selbst nach `description`, beim Namen, `@agent-<name>`, `--agent` | nein |
| Codex | `.codex/agents/` / `~/.codex/agents/` | eine TOML-Datei je Agent | `name`, `description`, `developer_instructions` | `features.*` | `model`, `model_reasoning_effort` | `mcp_servers` überschreibt nicht | auf Bitte oder wenn `AGENTS.md`/Skills delegieren | nein |
| Gemini CLI | `.gemini/agents/` / `~/.gemini/agents/`, Erweiterungen | `.md` mit YAML | `name`, `description` | `tools` (`*`, `mcp_*`) | `model`, `temperature`, `max_turns` | `mcpServers` (nur für den Agenten) | selbst, oder `@name` am Anfang | nicht dokumentiert |
| Copilot / VS Code | `.github/agents/`, `.claude/agents/` / `~/.copilot/agents/`, `~/.claude/agents/` | `.agent.md` oder `.md` | `description` | `tools` | `model` | `mcp-servers` (nur GitHub.com) | Auswahl, selbst | **ja, `.claude/agents/`** |
| Cursor | `.cursor/agents/`, `.claude/agents/` / dieselben unter `~` | `.md` mit YAML | keine | `readonly` | `model` | nicht dokumentiert | selbst, `/name`, beim Namen | **ja, `.claude/agents/`** |

## Einzelheiten

- **Claude Code** ([sub-agents](https://code.claude.com/docs/en/sub-agents)): Projekt vor Nutzer; die Kennung ist `name`, nicht der Pfad; unbekannte Felder werden übergangen. Weitere Felder: `skills`, `hooks`, `color`, `memory`, `maxTurns`, `effort`, `isolation`, `background`. Liest `AGENTS.md` selbst nur ohne `CLAUDE.md` ([memory](https://code.claude.com/docs/en/memory)).
- **Codex** ([subagents](https://learn.chatgpt.com/docs/agent-configuration/subagents)): `sandbox_mode`, `approval_policy`, `model_provider` und `mcp_servers` in einer Agenten-Datei überschreiben die übergeordnete Konfiguration nicht. Eingebaute Agenten `default`, `worker`, `explorer`; ein eigener gleichen Namens ersetzt sie. Unbestätigt: Vorrang Projekt oder Nutzer.
- **Gemini CLI** ([subagents](https://geminicli.com/docs/core/subagents/)): Jeder Agent erscheint dem Hauptagenten als Werkzeug seines Namens; ab Werk an (`experimental.enableAgents`). Unbestätigt: Vorrang, und ob `.agents/` oder `.claude/agents/` gelesen werden.
- **Copilot** ([custom agents](https://docs.github.com/en/copilot/reference/custom-agents-configuration), [VS Code](https://code.visualstudio.com/docs/agents/reference/custom-agent-file-reference)): VS Code liest Claude-Dateien aus `.claude/agents/` und bildet Werkzeug- und Modellnamen ab, nicht alle Laufzeitfunktionen.
- **Cursor** (Seite unter docs.grok.com, beschreibt Cursor): `.cursor/` vor `.claude/`; alle Felder optional.

## Gemeinsame Konventionen

- [`AGENTS.md`](https://agents.md/) definiert kein Agentenformat.
- [Agent Skills](https://agentskills.io/specification) definiert Skills, keinen Ort; `.agents/skills/` lesen Codex und Gemini, Claude Code nur `.claude/skills/` (siehe ADR 0035 auf dem Zweig der Workflows als Skills).
- **Für Agenten gibt es keinen neutralen Ordner.** Am weitesten reicht `.claude/agents/` (Claude Code, VS Code/Copilot, Cursor); Codex und Gemini brauchen je eine eigene Kopie.
