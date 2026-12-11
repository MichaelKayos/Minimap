# 03: Spike: Journal und Claude-CLI für Inbox-Turns

**What to build:** Klärt vor dem Bau, wie das Journal gespeichert wird und was `claude` für kurze Inbox-Turns verlässlich kann, mit echter Version.

**Type:** research

**Status:** needs-triage

Plan: [spec.md](../spec.md), Q1, Q9, Q11, Q14, Q16, Q23, §9, D08.

## Abnahmekriterien

- [ ] Journal-Technik entschieden: `node:sqlite` mit Electron 45 auf Windows und macOS gepackt geprüft, sonst Append-only-Journal mit einem Schreiber; keine neue native Abhängigkeit (Q23). Ergebnis als Entscheidung in der Spezifikation.
- [ ] Fähigkeitsmatrix mit echter `claude`-Version: `-p --session-id`, `-p --resume`, `--output-format stream-json`, strukturiertes Ergebnis (`reply`, `no_reply`, `delegate`, `request_human`), Flags je `capability_profile` (Q9), Fehlerbilder abgemeldet, offline, Rate limit.
- [ ] Geprüft, ob `claude --bg --resume <id> "<Antwort>"` eine angehaltene Session des Orchestrators fortsetzt (Q16).
- [ ] Geprüft, wie das Session-Read-Model Inbox-Sessions aus dem Journal ausblendet, ohne die Claude-Konfiguration zu ändern (Q14).
- [ ] Kein API-Key, keine Hooks; Befunde unter `research/` mit Quelle je Aussage.

## Comments
