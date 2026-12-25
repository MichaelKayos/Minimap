---
stage: verify
---
# 11: Codex: Konto der CLI in der Kontenliste

**What to build:** Die Kontenliste zeigt die Anmeldung der Codex-CLI als ein Konto, mit Zustand, Kontingent, Anmelden und Abmelden im Terminal.

**Type:** task

**Blocked by:** 06, 09

**Status:** ready-for-agent

**Plan:** [Entwurf](../specs/konten.md) Q12, C4, D18 · [Clickdummy](../prototype/kontenliste/README.md) · [ADR 0037](../../../docs/adr/0037-konten-als-eigene-konfigurationsordner.md)

## Abnahmekriterien

- [x] Terminal und Kontingent von Codex laufen mit der Anmeldung in `~/.codex` (oder `CODEX_HOME` der Umgebung). Dafür liest und speichert Minimap keine Codex-Tokens.
  - Prüfung: critical · Test des Startwegs, Review · manual
- [x] Codex erscheint in der Kontenliste als ein Konto mit Kontozustand als Wort und Kontingentfenstern, ohne E-Mail oder Kennung. Anmelden und Abmelden laufen im Terminal über den Befehl der CLI.
  - Prüfung: standard · Komponententest · studio
- [x] Die Rechte des Codex-Chats sind unverändert.
  - Prüfung: critical · Review: Startargumente und Ordner des Chats unverändert · manual

## Comments

2026-12-20: Übergabe an den Autopilot.

2026-12-23: Neu gefasst (D17): eine Anmeldung statt zweier Zugänge. Vorher sollte die Kontenliste beide nur anzeigen.

2026-12-24: Der Nutzer hat entschieden, dass der Codex-Chat seine Anmeldung behält (D18). Die Kriterien zum Chat (Anmeldung der CLI, alte Tokens entfernen, bestehende Chats, Rechte) sind nach [16](16-codex-chat-mit-anmeldung-der-cli.md) gezogen.

2026-12-24: Gebaut in Welle 6, Prüfung am Ende. Commit `163928e93`. Grenze: Ein `codex` in einem fremden Terminal sieht Minimap vor dem Abmelden nicht.

2026-12-24: Prüfung: alle Kriterien erfüllt (`codex-account.test.ts`, `account.test.ts`, `terminal.test.ts`). Nach der Prüfung behoben: Chats von Codex zählen nicht beim Abmelden der CLI, und ihr Limit und ihre Fenster stehen nicht an deren Konto (`febe006c1`, `73572081e`). Grenze: Keine eigene Journey für die Zeile von Codex. `CI grün` auf `9f9dceb29` (Lauf 51530868447: Unit-Tests, ganze E2E-Suite und Coverage unter Linux, Plattform-Tests unter Windows; für macOS war bei GitHub kein Rechner frei).
