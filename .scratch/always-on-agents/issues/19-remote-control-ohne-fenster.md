# 19: Remote Control für Sessions ohne Fenster

**What to build:** Auf einem echten Rechner klären, ob Remote Control von Claude Code eine mit `claude --bg` gestartete Session von claude.ai oder der App aus erreichbar macht, nach einmaliger Einrichtung durch den Nutzer.

**Type:** research

**Status:** ready-for-human — braucht einen Rechner mit claude.ai-Anmeldung

Plan: [specs/rechneruebergreifend.md](../specs/rechneruebergreifend.md), Q99.

## Abnahmekriterien

- [ ] Belegt per Versuch, ob eine `claude --bg`-Session mit `remoteControlAtStartup: true` in den Benutzereinstellungen erreichbar ist, und ob die einmalige Rückfrage „Enable Remote Control?“ einen Start ohne Terminal blockiert.
  - Prüfung: critical · Versuch unter Windows und Linux, Ergebnis mit Version von Claude Code · manual
- [ ] Vorschlag, wie die Anleitung (the-minimap-cli/05) die Einrichtung beschreibt, ohne dass Minimap Claudes Konfiguration schreibt (ADR 0028).
  - Prüfung: standard · Vorschlag ändert keine Datei von Claude · manual
- [ ] Ergebnis unter `research/remote-control.md`.
  - Prüfung: standard · Quellen und Versuch genannt · manual

## Comments

2026-12-19: Doku-Stand (remote-control.md, agent-view.md): Remote Control per `--remote-control` oder `remoteControlAtStartup`, nur mit claude.ai-Anmeldung, bei Team/Enterprise vom Admin freizuschalten; ob `--bg`-Sessions erreichbar sind, sagt die Doku nicht.

2026-12-19: Bei der Person: Versuch auf einem echten Rechner mit claude.ai-Anmeldung.
