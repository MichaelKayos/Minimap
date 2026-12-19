# 03: Ein Register für Agentenwerkzeuge

**What to build:** Brauchen die geplanten MCP-Server (Interaktionen, Erweiterungen, Arbeitsstände) ein gemeinsames Register mit einer Regel, welche Session welches Werkzeug bekommt?

**Type:** research

**Blocked by:** 02, agent-harness/01

**Status:** needs-triage

[Spec](../spec.md) · Draft-PR #75 `specs/vertrag.md` · Draft-PR #49 `specs/architektur.md` Abschnitt 10 · M15-Ticket 69 (Draft-PR #100) · Host-Werkzeuge für Codex in Draft-PR #111 · `src/main/adapters/studio-tool/host.ts`

## Abnahmekriterien

- [ ] Die drei Server sind mit Start, Einbindung je Session-Art, Freigabe und Schreibgrenzen verglichen. Es ist festgehalten, wie heute jeder Anbieter Server einbindet (Claude nativ: leere `mcpServers`).
  - Prüfung: standard · Tabelle mit Codeverweisen · manual
- [ ] Die Empfehlung nennt, wer über die Werkzeuge einer Session entscheidet. Dabei bleibt die Linie gewahrt: keine Server und Hooks aus Projektdateien und keine Änderung an der Konfiguration von Claude Code.
  - Prüfung: review · Abgleich mit `PRODUCT.md` · manual
- [ ] Der Grundsatz „ein Werkzeug genügt“ aus FreeHand (B4) ist für eigene Modellaufrufe bewertet.
  - Prüfung: standard · Urteil in der Recherche nachgetragen · manual

## Comments

18.12.2026 · Verschoben aus agent-harness/05 in den neuen Bereich `agentenwerkzeuge`.
