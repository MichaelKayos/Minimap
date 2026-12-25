# 03: Ein Register für Agentenwerkzeuge

**What to build:** Brauchen die geplanten MCP-Server (Interaktionen, Erweiterungen, Arbeitsstände) ein gemeinsames Register mit einer Regel, welche Session welches Werkzeug bekommt?

**Type:** research

**Blocked by:** 02, agent-harness/01

**Status:** wontfix — ersetzt durch ADR 0034 und ADR 0047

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

2026-12-19 · Gebaute Grundlage seit [ollama-integration](../../ollama-integration/spec.md): Die Ollama-Schleife hat ein Register mit geschlossenen Quellen `own`, `extensions`, `studio`, `mail`, `foreign-mcp` (`src/shared/local-agent/tools.ts:17`, `src/main/local-agent/registry.ts`), Pflichtfreigabe für `foreign-mcp` und Erlaubnis je Werkzeug für die Session (G13, G15, G35). Es gilt nur für die eigene Schleife (G28) und beantwortet die Frage dieses Tickets nicht; für Kriterium 1 ist es ein vierter Fall neben den drei Servern: Minimaps Werkzeuge laufen dort direkt im Prozess, nicht als stdio-Server ([ollama-integration/10](../../ollama-integration/issues/10-minimap-mcp-werkzeuge.md)). Zu Kriterium 3 (B4, „ein Werkzeug genügt“): Für Ollama hat das Grilling das Gegenteil gewählt, fünf eigene, auf kleine Modelle zugeschnittene Werkzeuge und keine Shell in der ersten Fassung (G2, G8, G14; Shell offen in [ollama-integration/13](../../ollama-integration/issues/13-grilling-shell-werkzeug.md)). Wie von Agenten gebaute Werkzeuge dort hineinkämen, steht als offene Frage in der [Spec](../spec.md#offene-fragen).

- 2026-12-20, Triage: Status bleibt. Wird `ready-for-agent`, sobald das Rechte-Grilling [02](02-rechte-eines-werkzeugs-grillen.md) entschieden ist.
- 2026-12-20 · Abgrenzung zu agenten-zugriff (#280): Minimaps eigene Werkzeuge stehen seit ADR 0034 im Katalog der Agenten-API (`src/shared/agent-api/catalog.ts`, `defineOperation`) und im einen Server `minimap`; welche Session ihn bekommt, regelt `src/main/app/session-servers.ts`. Dieses Ticket behandelt nur von Agenten gebaute und fremde Werkzeuge und gleicht gegen diesen Katalog ab.
- 2026-12-23: Entfällt, der Nutzer hat zugestimmt. Die Frage ist beantwortet: Es gibt einen Server `minimap`, und Minimaps Werkzeuge sind Operationen im Katalog der Agenten-API ([ADR 0034](../../../docs/adr/0034-agenten-api-nach-anwendungsfaellen.md), [ADR 0047](../../../docs/adr/0047-ein-server-minimap-fuer-agenten-api-und-interaktionen.md)). Von Agenten gebaute Werkzeuge stehen als offene Frage in [02](02-rechte-eines-werkzeugs-grillen.md).
