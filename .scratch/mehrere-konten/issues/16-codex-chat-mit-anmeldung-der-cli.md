# 16: Codex-Chat mit der Anmeldung der CLI

**What to build:** Der Codex-Chat nutzt die Anmeldung der Codex-CLI, ohne mehr Rechte als heute, und Minimap legt keine Codex-Tokens mehr ab.

**Type:** task

**Blocked by:** einen Schalter der Codex-CLI, mit dem `codex app-server` die Anmeldung nutzt, aber Einstellungen, Regeln, `.env` und `environments.toml` auslässt (D18)

**Status:** needs-info

**Plan:** [Entwurf](../specs/konten.md) Q6, C1, D17, D18 · [ADR 0037](../../../docs/adr/0037-konten-als-eigene-konfigurationsordner.md) · [openai/codex#67520](https://github.com/openai/codex/issues/67520)

## Abnahmekriterien

- [ ] Der Chat läuft mit der Anmeldung in `~/.codex` (oder `CODEX_HOME` der Umgebung). Minimap liest und speichert keine Codex-Tokens.
  - Prüfung: critical · Test des Startwegs, Review · manual
- [ ] Einstellungen, MCP-Server, Regeln, `.env` und `environments.toml` aus `~/.codex` erweitern die Rechte des Chats nicht, und der Chat schreibt nichts in `config.toml`.
  - Prüfung: critical · Test je Art gegen das echte Programm mit leerem Ordner, Review · manual
- [ ] Bisher abgelegte Codex-Tokens entfernt Minimap aus den App-Daten, erst wenn der neue Weg gilt.
  - Prüfung: review · Test mit altem Stand · manual
- [ ] Bestehende Codex-Chats bleiben lesbar. Lässt sich einer nicht fortsetzen, nennt Minimap den Grund.
  - Prüfung: review · Test mit altem Stand · manual
- [ ] Anmelden und Abmelden von Codex stehen nur noch in der Kontenliste (C1).
  - Prüfung: standard · Komponententest · studio

## Comments

2026-12-24: Aus 11 herausgelöst (D18).

2026-12-24: Bleibt blockiert (D28). openai/codex#67520 ist offen und ohne Antwort. Bei jeder stabilen Fassung von Codex wieder prüfen.
