# 27: Ein Zustellweg je Anbieter für `minimap` über das Aufrufmodul

**What to build:** Claude nativ bekommt `minimap` über stdin `mcp_set_servers`, Terminal-Starts über die eigene Datei für `--mcp-config` je Session, Codex über `config.mcp_servers` des Threads; alle drei als Einträge des Aufrufkatalogs (ADR 0045), mit einer Allowlist `mcp__minimap__*` und einer Prüfung im `init` ([ADR 0047](../../../docs/adr/0047-ein-server-minimap-fuer-agenten-api-und-interaktionen.md)).

**Type:** task

**Blocked by:** 23, 26, cli-aufrufe/03, cli-aufrufe/04, cli-aufrufe/06

**Status:** needs-triage

Hier ist [20](20-claude-nativ-bekommt-minimap-per-mcp-config.md) aufgegangen (Weg über stdin statt `--mcp-config`). Braucht das Aufrufmodul aus #315 (`feature/cli-aufrufe`); wo das Ticket gebaut wird, hängt an offener Frage 1 der ADR.

## Abnahmekriterien

- [ ] Claude nativ: `--strict-mcp-config` mit leerer `--mcp-config` bleibt, sonst nichts in der Konfiguration; `minimap` kommt als erste Zeile auf stdin (`mcp_set_servers`), auch unter `--safe-mode`; kein Token in einer Befehlszeile, `MINIMAP_AGENT_TOKEN` bleibt in der Umgebung des Turns für die CLI, der Eintrag trägt das Token nur, wenn 23 es verlangt. *(aus 20, aufgegangen 2026-12-22, Weg geändert)*
  - Prüfung: review · Test der Argumente und der stdin-Zeile am Aufrufkatalog, Live-Beleg aus 23 · manual
- [ ] Der Aufrufkatalog hat für die Steueranfrage auf stdin eine Art (Vorschlag `stdin`, Rolle `protocol`); die Vorschau zeigt den Eintrag mit gekürztem Token.
  - Prüfung: standard · Test der Vorschau · manual
- [ ] Eine Allowlist: `mcp__minimap__*` an einer Stelle; `--allowedTools` mit Namen von `minimap-interactions` entfällt.
  - Prüfung: standard · Test der Argumente · manual
- [ ] Eine Prüfung im `init` (`activities.ts`): nur `minimap` ist erlaubt, mit Werkzeugen, die dieser Aufrufer bekommen darf; die Fähigkeit `interactions` folgt aus Server und Operationen der Erweiterung.
  - Prüfung: standard · Test mit `init` mit und ohne Operationen der Erweiterung, mit fremdem Server · manual
- [ ] `claudeSafeMode` nimmt `minimap` nicht mehr weg (`sessionServers().claude.enabled`); die Einstellung nennt die Folge nicht mehr.
  - Prüfung: standard · Test mit Safe-Mode an · manual
- [ ] Terminal-Starts (`claude --bg`, Autopilot): eine Datei je Session mit nur `minimap` (Token oder nur Variablennamen nach 23 und offener Frage 9 der ADR), vor jedem Wecken neu geschrieben, ohne Server, wenn die Agenten-API für den Ordner aus ist; kein `--strict-mcp-config`, keine Werkzeugliste (Pro-Modus).
  - Prüfung: standard · Test wie `session-tool.test.ts` · manual
- [ ] Codex: `minimap` über `config.mcp_servers` in `thread/start` und `thread/resume`, geprüft mit `mcpServerStatus/list`; der Weg über `-c` beim Start des App Servers entfällt erst, wenn 23 den neuen belegt; `offeredBy` bleibt für die Fähigkeit `interactions`.
  - Prüfung: standard · Test mit `tests/fakes/codex-app-server.ts` · manual
- [ ] Von Hand: Claude nativ mit `minimap` starten und `view_show` und eine Operation der Interaktionen aufrufen, einmal mit `claudeSafeMode`. *(aus 20, aufgegangen 2026-12-22)*
  - Prüfung: critical · Session antwortet mit Ergebnis beider Aufrufe · manual

## Comments
- 2026-12-22 (Entscheidung, Nutzer): Alle Vorschläge der ADR 0047 übernommen. Für dieses Ticket: Codex im Terminal bekommt `minimap` über `-c` (7); der eigene Eintrag von Minimap gewinnt vor `.mcp.json` (8); die Datei für `--mcp-config` trägt nur `\`, `claude --bg` bekommt das Token in seine Umgebung (9).
