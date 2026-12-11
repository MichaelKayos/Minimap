# 03: Spike: Journal und Claude-CLI für Inbox-Turns

**What to build:** Klärt vor dem Bau, wie das Journal gespeichert wird und was `claude` für kurze Inbox-Turns verlässlich kann, mit echter Version.

**Type:** research

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Q1, Q9, Q11, Q14, Q16, Q23, Q33, Q34, §9, D08.

## Abnahmekriterien

- [x] Journal-Technik entschieden: `node:sqlite` mit Electron 45 auf Windows und macOS gepackt geprüft, sonst Append-only-Journal mit einem Schreiber; keine neue native Abhängigkeit (Q23). Ergebnis als Entscheidung in der Spezifikation.
- [ ] Fähigkeitsmatrix mit echter `claude`-Version: `-p --session-id`, `-p --resume`, `--output-format stream-json`, strukturiertes Ergebnis (`reply`, `no_reply`, `delegate`, `request_human`), Flags je `capability_profile` (Q9), Fehlerbilder abgemeldet, offline, Rate limit.
- [ ] Geprüft, ob `claude --bg --resume <id> "<Antwort>"` eine angehaltene Session des Orchestrators fortsetzt (Q16).
- [x] Geprüft, wie das Session-Read-Model Inbox-Sessions aus dem Journal ausblendet, ohne die Claude-Konfiguration zu ändern (Q14).
- [x] TanStack AI geprüft (Q34): `@tanstack/ai-claude-code` und `@tanstack/ai-codex` gegen die Bedingungen aus Q34 (Anmeldung `authMode: 'host'`, nie API-Key; `permissionMode` gesetzt, nie `bypassPermissions`; das `claude` des Nutzers statt einer mitgelieferten Kopie; Lauf im Ordner der Umgebung ohne entfernte Sandbox; Fortsetzen per Session-ID; strukturiertes Ergebnis; Abbruch), dazu Version, Reife, Größe im Paket und ob der Adapter die CLI oder das Agent SDK startet. Ergebnis: einsetzen oder eigener Adapter, mit Grund.
- [x] Kein API-Key, keine Hooks; Befunde unter `research/` mit Quelle je Aussage.

## Comments

- Entscheidungen zu Q23 und Q34 und Fähigkeitsmatrix im [Spike](../research/agent-inbox/spike-03.md). Windows-Runtime, neue und fortgesetzte Print-Turns, drei Rechteprofile, Abmeldung und Netzwerk-Timeout gemessen. Claude verlangt Vertrauen für den Hintergrundstart. Die Fortsetzung mit Antwort, ein tatsächlich erreichtes Rate-Limit und ein gepackter Lauf auf macOS sind offen.

- Der Spike bestätigt neue und fortgesetzte Stream-JSON-Turns mit der installierten CLI. Das Ratenlimit wurde nicht ausgelöst; der Hintergrundstart im Testordner wurde wegen fehlenden Ordnervertrauens verweigert.
