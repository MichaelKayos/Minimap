---
stage: verify
---
# 04: Interaktive Gemini-Sessions im Minimap-Terminal

**What to build:** Starten, Fortsetzen, Beenden, Status-Erkennung und Ticket-/Feature-Verknüpfung von interaktiven Gemini-Sessions (`agy`) direkt im Minimap-PTY umsetzen.

**Type:** task

**Blocked by:** 02, 03

**Status:** ready-for-agent

## Beschreibung

- Neue Gemini-Sessions starten über `agy` direkt im Minimap-PTY mit den gewählten Optionen (`--model`, `--mode`, `--effort`, optionalem Start-Prompt `-i` sowie Worktree-Umgebungsvariablen wie `MINIMAP_WORKTREE`, `MINIMAP_PORT_BASE` usw.).
- Bestehende, beendete Gemini-Unterhaltungen lassen sich über `agy --resume <id>` direkt im Minimap-Terminal fortsetzen; ein paralleles Öffnen derselben Session durch zwei Minimap-Terminals bleibt verhindert.
- Sauberer Aufbau (Start-Schritte im Rahmen der Session), Beenden der laufenden Session, Status als Wort (*läuft*, *frei*, *braucht dich*, *beendet*) sowie Verknüpfung an Tickets und Features (`sessions:` im Frontmatter) funktionieren analog zu Claude-Sessions.
- Grenzen gemäß Spec: kein Live-Übernehmen fremder laufender Terminal-Sessions (`attach`).

## Abnahmekriterien

- [x] Eine neue Gemini-Session lässt sich aus Minimap im PTY starten (mit und ohne Start-Prompt, mit gewählten Flags `--model`, `--mode`, `--effort` sowie in Worktrees).
- [x] Eine beendete Gemini-Session lässt sich über `agy --resume <id>` in Minimap fortsetzen und laufende Gemini-Sessions lassen sich sauber beenden.
- [x] Status (*läuft*, *frei*, *braucht dich*, *beendet*) wird korrekt ermittelt und als Wort geführt.
- [x] Verknüpfung mit Tickets und Features speichert und liest Gemini-Sessions genauso wie Claude-Sessions.
- [x] Unit-Tests decken Startbefehl, Resume, Beenden, Status-Übergänge und Session-Zugang (`session-access`) ab.
- [x] `npm run check` und `npm run quality:change` sind grün.

## Comments

- Commits: `2a4246d8f`, `53a582cf8`, `58ac81e91`, `dd27fb28b` — gebaut in Welle 3, Prüfung am Ende.
- Gesamtprüfung & Review-Fixes (`51fbb299c`, `6b531f785`, `ffa70bb62`, `1ae8e61c1`, `b84968f1f`, `6e47d1975`): `format:check`, `typecheck`, `oxlint`, `eslint .`, alle 1331 Unit-/Lint-Testdateien (`npm test --coverage`), `build`, `budget`, `npm run quality:change -- --base 607506466` (0 Befunde) sowie Fake-E2E grün. Manuell prüfen: echte `agy`-Session im Minimap-Terminal starten, beenden und per `agy --resume` fortsetzen.
