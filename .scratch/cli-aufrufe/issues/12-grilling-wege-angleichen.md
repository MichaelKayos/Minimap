# 12: Grilling: Umgebung und Isolation der Wege angleichen?

**What to build:** Der Nutzer entscheidet, ob die Unterschiede aus den Auffälligkeiten des Inventars Vorgaben werden, die gleich sind: Claude-Turns ohne `--safe-mode`, Wege mit der Konfiguration des Nutzers, geerbte Umgebung bei Codex-Kontingent und Antigravity.

**Type:** grilling

**Blocked by:** 02

**Status:** needs-triage

## Abnahmekriterien

- [ ] Je Auffälligkeit eine Entscheidung (angleichen, so lassen, oder nur einstellbar) in der Spec.
  - Prüfung: critical · Entscheidungen des Nutzers in der Spec · manual
- [ ] Je Änderung einer Vorgabe ein Ticket mit Test auf den neuen Aufruf.
  - Prüfung: standard · Tickets angelegt · manual

## Comments

- 2026-12-23: Die Filterfrage aus [laufgrenzen/02](../../laufgrenzen/issues/02-umgebung-und-isolation.md) gehört hierher: Claude im Terminal, `claude --bg`, Codex im Terminal und Gemini erben die ganze Umgebung, der Chat nur eine Auswahl ([Recherche](../../laufgrenzen/research/umgebung/ergebnis.md)). Der Nutzer hat am 2026-12-20 einen Filter für den Autopiloten vorerst abgelehnt.
  - [security/12](../../security/issues/12-umgebung-gestarteter-sessions-zwei-lecks.md) entfernt nur Kennungen fremder Claude-Sessions (`FOREIGN_SESSION`), keine Anmeldung. `ANTHROPIC_API_KEY`, `CLAUDE_CODE_OAUTH_TOKEN` oder `CLAUDE_CONFIG_DIR` aus der Umgebung des Nutzers erreichen diese Sessions weiter. Das zählt für den offenen PR #267 (mehrere Konten): Eine geerbte Anmeldung kann das gewählte Konto überdecken.
