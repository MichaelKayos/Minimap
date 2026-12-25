---
stage: verify
---

# 27: Ein Zustellweg je Anbieter für `minimap` über das Aufrufmodul

**What to build:** Claude nativ bekommt `minimap` über stdin `mcp_set_servers`, Terminal-Starts über die eigene Datei für `--mcp-config` je Session, Codex über `config.mcp_servers` des Threads; alle drei als Einträge des Aufrufkatalogs (ADR 0045), mit einer Allowlist `mcp__minimap__*` und einer Prüfung im `init` ([ADR 0047](../../../docs/adr/0047-ein-server-minimap-fuer-agenten-api-und-interaktionen.md)).

**Type:** task

**Blocked by:** 23, 26, cli-aufrufe/03, cli-aufrufe/04, cli-aufrufe/06

**Status:** ready-for-agent

Hier ist [20](20-claude-nativ-bekommt-minimap-per-mcp-config.md) aufgegangen (Weg über stdin statt `--mcp-config`). Braucht das Aufrufmodul aus #315 (`feature/cli-aufrufe`); wo das Ticket gebaut wird, hängt an offener Frage 1 der ADR.

## Abnahmekriterien

- [x] Claude nativ: `--strict-mcp-config` mit leerer `--mcp-config` bleibt, sonst nichts in der Konfiguration; `minimap` kommt als erste Zeile auf stdin (`mcp_set_servers`), auch unter `--safe-mode`; kein Token in einer Befehlszeile, `MINIMAP_AGENT_TOKEN` bleibt in der Umgebung des Turns für die CLI, der Eintrag trägt das Token nur, wenn 23 es verlangt. *(aus 20, aufgegangen 2026-12-22, Weg geändert)*
  - Prüfung: review · Test der Argumente und der stdin-Zeile am Aufrufkatalog, Live-Beleg aus 23 · manual
  - Beleg: Aufzeichnungen `fixtures/cli-aufrufe/claude-chat/{lesen,freigabe,voll}-server.json` und `lesen-server-abgesichert.json` (leere `--mcp-config`, `minimap` als erste Zeile, kein Token); `tests/unit/main/adapters/claude-native/session-server.test.ts`; Live-Beleg des Wegs in 23. Der Eintrag trägt kein Token: Er erbt die Umgebung des Turns.
- [x] Der Aufrufkatalog hat für die Steueranfrage auf stdin eine Art (Vorschlag `stdin`, Rolle `protocol`); die Vorschau zeigt den Eintrag mit gekürztem Token.
  - Prüfung: standard · Test der Vorschau · manual
  - Beleg: `src/shared/cli-calls/claude.ts` (Eintrag `mcp-set-servers`, Art `stdin`, Rolle `protocol`); `preview.test.ts`: `<mcp-set-servers>` vor `<prompt>`, `MINIMAP_AGENT_TOKEN` als `…`. Der Eintrag selbst hat kein Token, gekürzt steht es in der Umgebung.
- [x] Eine Allowlist: `mcp__minimap__*` an einer Stelle; `--allowedTools` mit Namen von `minimap-interactions` entfällt.
  - Prüfung: standard · Test der Argumente · manual
  - Beleg: `permissions.allow` in `--settings`; `claude-recording.test.ts` ohne `--allowedTools`, das als Zusatzargument gesperrt bleibt (`extras-locked.test.ts`).
- [x] Eine Prüfung im `init` (`activities.ts`): nur `minimap` ist erlaubt, mit Werkzeugen, die dieser Aufrufer bekommen darf; die Fähigkeit `interactions` folgt aus Server und Operationen der Erweiterung.
  - Prüfung: standard · Test mit `init` mit und ohne Operationen der Erweiterung, mit fremdem Server · manual
  - Beleg: `session-server.test.ts` (mit und ohne Operationen, fremder Server, früherer Server `minimap-interactions`).
- [x] `claudeSafeMode` nimmt `minimap` nicht mehr weg (`sessionServers().claude.enabled`); die Einstellung nennt die Folge nicht mehr.
  - Prüfung: standard · Test mit Safe-Mode an · manual
  - Beleg: `safe-mode.test.ts`, `ProviderClaudeSafeMode.test.ts` (kein Satz zu Folgen mehr).
- [x] Terminal-Starts (`claude --bg`, Autopilot): eine Datei je Session mit nur `minimap` (Token oder nur Variablennamen nach 23 und offener Frage 9 der ADR), vor jedem Wecken neu geschrieben, ohne Server, wenn die Agenten-API für den Ordner aus ist; kein `--strict-mcp-config`, keine Werkzeugliste (Pro-Modus).
  - Prüfung: standard · Test wie `session-tool.test.ts` · manual
  - Beleg: `tests/unit/main/agent-api/session-server-files.test.ts`, `decision-waits.ticket-run.test.ts` (Ersatz-CLI), Aufzeichnungen `claude-background/start-server.json`, `claude-autopilot/start-server.json`.
- [x] Codex: `minimap` über `config.mcp_servers` in `thread/start` und `thread/resume`, geprüft mit `mcpServerStatus/list`; der Weg über `-c` beim Start des App Servers entfällt erst, wenn 23 den neuen belegt; `offeredBy` bleibt für die Fähigkeit `interactions`.
  - Prüfung: standard · Test mit `tests/fakes/codex-app-server.ts` · manual
  - Beleg: `runtime.test.ts`, `process.test.ts` (kein `mcp_servers` in den Argumenten), `thread-server.test.ts`, `served-operations.test.ts` (Neustart mit `thread/resume`, nie im Turn, Grund `server-conflict`), `parts.codex.platform.test.ts`.
- [x] Von Hand: Claude nativ mit `minimap` starten und `view_show` und eine Operation der Interaktionen aufrufen, einmal mit `claudeSafeMode`. *(aus 20, aufgegangen 2026-12-22)*
  - Prüfung: critical · Session antwortet mit Ergebnis beider Aufrufe · manual
  - Beleg: manuell 2026-12-24, Claude Code 2.1.355 (Haiku 5.5), Windows 11: Im Chat antworteten `view_show` und `interactions_create` mit `ok: true`, ohne Rückfrage nach Erlaubnis, und die Session nannte beide Ergebnisse; ebenso in einer zweiten Session mit `--safe-mode` in der Befehlszeile. Einzelheiten im Kommentar vom 2026-12-24 (Prüfung mit echten Programmen).

## Comments
- 2026-12-22 (Entscheidung, Nutzer): Alle Vorschläge der ADR 0047 übernommen. Für dieses Ticket: Codex im Terminal bekommt `minimap` über `-c` (7); der eigene Eintrag von Minimap gewinnt vor `.mcp.json` (8); die Datei für `--mcp-config` trägt nur `\`, `claude --bg` bekommt das Token in seine Umgebung (9).
- 2026-12-24 (Entscheidung, Nutzer): Die Datei für `--mcp-config` trägt Token und Tür im Klartext (ersetzt Entscheidung 9). Ändert sich die Liste der Werkzeuge: `tools/list_changed` für laufende Terminal-Sessions von Claude, Neustart des App Servers mit `thread/resume` vor der nächsten Nachricht bei Codex. Siehe Nachtrag in ADR 0047.

2026-12-24 (Umsetzung, Claude): Gebaut. Lokal belegt; CI, E2E und die Prüfung mit echtem Programm stehen aus.

Entscheidungen beim Bau:

- **Prüfung im `init`:** Sie nimmt jeden Namen des Katalogs an, nicht nur die gerade angebotenen: Ein Schalter, der während des Starts umgelegt wird, kostet so keinen Turn. Ob ein Aufruf darf, entscheidet das Tor.
- **Claude im Terminal:** Jeder Start in einem Ordner mit Agenten-API bekommt die Datei mit `minimap`, auch ohne Interaktionen. Nur dazu: kein `--strict-mcp-config`, keine Werkzeugliste.
- **`minimap autopilot` (ohne Fenster):** Dort gibt es keine Tür, also bekommen die Läufe keinen Server. Auch `minimap-interactions` erreichte dort nie eine App; kein Rückschritt.
- **Codex:** Die Operationen der Interaktionen stehen in `minimap` für jede Unterhaltung, auch wenn `offeredBy` nein sagt; dann bleibt nur die Fähigkeit `interactions` auf „nicht unterstützt“. Ein Token je App Server. `default_tools_approval_mode` ist `approve`, weil das Tor entscheidet. Ändern sich Profil und Operationen zugleich, startet der App Server zweimal.
- **Codex im Terminal:** `minimap` kommt über `-c`, das Token nennt der Eintrag nur mit Namen. *(Berichtigt 2026-12-24: Bis Ticket 29 bekam das Terminal gar kein Token, jeder Aufruf antwortete `no-caller`, auch `view_show`. Seit 29 hat es ein Token mit Lauf, samt Interaktionen.)* Hat das Projekt oder der Ordner von Codex einen Eintrag `minimap` mit `url`, startet Codex ohne unseren.
- **Eintrag des Projekts mit `url` im Chat:** Der Start nennt den Grund („Der Eintrag „minimap“ in .codex/config.toml verhindert den Start.“). Beim Ordner von Codex zählt `CODEX_HOME` der App, nicht eine Zusatzvariable des Nutzers.
- **Zusatzargumente:** `--allowedTools` (Claude nativ) und `-c mcp_servers.minimap…` (Codex, Chat) bleiben gesperrt, obwohl kein Eintrag sie mehr setzt (`reserved` in `CallPath`).

Prüfung mit echtem Programm (Kriterium 8), im Entwicklungs-Profil, nie in Sessions des Nutzers:

1. `npm run live -- start --folder=<Testordner mit Git>`, den Ordner öffnen. Einstellungen › Agenten-API: `minimap` an. Interaktionen für den Ordner an.
2. Neue Session „Claude Code“ (Chat), Profil Lesen, Prompt: „Rufe `view_show` auf, danach `open_file` für README.md, danach `interactions_create` mit einer Auswahl aus zwei Optionen, und nenne alle Ergebnisse.“ Erwartet: `view_show` nennt, was der Nutzer gerade sieht; `open_file` (seit Ticket 10) öffnet README.md oder schlägt es vor, solange der Fokus in einem Feld steht; die Frage erscheint in Minimap; die Session nennt alle Ergebnisse, keine Rückfrage nach Erlaubnis für `mcp__minimap__*`.
3. Die Frage beantworten: Die Antwort kommt in derselben Session an.
4. Einstellungen › Anbieter › „Claude Code im abgesicherten Modus starten“ an, Schritt 2 in einer neuen Session. Erwartet: dasselbe Ergebnis.
5. Während des Laufs die Befehlszeile des Prozesses `claude` ansehen (Windows: `Get-CimInstance Win32_Process -Filter "Name='claude.exe'" | Select CommandLine`): Sie enthält kein `mma_`.
6. Session-Art „Terminal“ (`claude --bg`) im selben, von Claude als vertraut bestätigten Ordner, Prompt wie in 2: dasselbe Ergebnis. In den App-Daten steht unter `interactions-tool/` genau eine Datei `session-….json` für sie, nur mit `minimap`.
7. Codex, Chat: Prompt wie in 2. Dann Interaktionen für den Ordner aus, nächste Nachricht „Welche Werkzeuge von minimap hast du?“: Der Thread läuft weiter, `interactions_*` fehlt.
8. Codex, Chat, in `.codex/config.toml` des Testordners `[mcp_servers.minimap]` mit `url = "http://127.0.0.1:1/mcp"`, Ordner in Codex vertraut: Der Start nennt den Eintrag als Grund.
9. Codex im Terminal („Codex · Terminal“) im selben Ordner, Prompt wie in 2: dasselbe Ergebnis; die Frage nennt die Session. In der Befehlszeile von `codex` steht kein `mma_`.

2026-12-24 (Prüfung mit echten Programmen, Claude): Claude Code 2.1.355 mit Haiku 5.5, codex-cli 0.175.0 mit `gpt-6-luna`, Windows 11, Stand `55827835a`. Eigene Profile und ein eigener Testordner.

- **1 bis 3, Chat:** bestanden. Beide Aufrufe `ok: true`, keine Rückfrage. Die Seite stand mit „Offen“ im Chat; die Antwort „Rot“ kam in derselben Session an (`interactions_wait`, `interactions_responses`).
- **4, abgesicherter Modus:** bestanden, gleiches Ergebnis.
- **5, Befehlszeilen:** bestanden. Ein Beobachter schrieb 1508 Prozessstarts der Test-Apps mit, keiner mit `mma_` (auch `claude --bg` und Codex). Er fragt im Takt ab, sehr kurze Prozesse können fehlen.
- **6, `claude --bg`:** bestanden. Beide Aufrufe liefen, genau eine Datei `session-….json` für die Session, nur mit `minimap`. Der Start ging nur ohne den Dialog oder mit abgeschalteter Erweiterung `pull-requests` (Fehler A).
- **7, 8, Codex im Chat:** nicht geprüft. Der Chat braucht eine eigene Anmeldung von Minimap bei ChatGPT im Browser (`signed-out`, obwohl `codex login status` angemeldet meldet); die macht nur der Nutzer. Im Terminal geprüft: Mit dem Eintrag `url` startet Codex ohne unseren Server, wie entschieden.
- **9, „Codex · Terminal“:** beide Aufrufe bestanden, der Name der Session offen. `view_show` lief ohne Rückfrage; vor `interactions_create` fragt Codex „Allow the minimap MCP server to run tool …?“ (hier mit `-a on-request`, einmal erlaubt). Danach `pending`, die Frage steht unter „Entscheidungen“. Nach einem Neustart der App, das Terminal war zu, hieß die Session dort „Unbekannte Session“; bei offenem Terminal nicht angesehen. Kein `mma_` in der Befehlszeile.

Zu Schritt 2: `view_show` nimmt keine Datei an, es sagt, was der Nutzer gerade sieht. „Die Ansicht öffnet README.md“ ist falsch erwartet, kein Fehler der App. *(Berichtigt 2026-12-24: Schritt 2 ruft zum Öffnen jetzt `open_file` aus Ticket 10 auf; damit noch nicht mit echtem Claude geprüft.)*

**Fehler A, Start aus dem Dialog endet mit „abgebrochen“, ohne Grund** (dreimal gesehen; mit `pull-requests` aus startet derselbe Dialog): Hat das Repo `extensions.worktreeConfig`, lehnt `safeConfig` ab (`src/main/adapters/git-cli/personal.ts:23` und `:94`, `blocked`). `src/renderer/src/stores/personal-target.ts:223` macht daraus `worktree-cancelled`, und die Oberfläche zeigt einen Abbruch, den niemand auslöste. Vorschlag: eine eigene Art mit Grund statt `worktree-cancelled`; und prüfen, ob `extensions.worktreeConfig` allein sperren muss.

2026-12-24 (Nacharbeit zur Prüfung, Claude):

- **Session endete, während Minimap zu war:** `endGone` prüft jetzt auch die gemerkten Sessions früherer Starts. Nennt eine Abfrage die Session nicht mehr, steht in ihrer Datei kein Server. Antwortet ihr Konto nicht, bleibt die Datei bis zum nächsten Mal.
- **„Unbekannte Session“ bei Codex im Terminal:** kein Verlust durch den Neustart. Minimap kennt nur die Kennung des Terminals, nicht das Gespräch in der CLI, und führt Codex im Terminal nie in der Liste der Sessions. Die Frage speichert aber ihren Anbieter; „Entscheidungen“ und der Rahmen nennen ihn jetzt („Codex“).
- **Rückfrage von Codex vor `interactions_create`:** folgt aus der eigenen Einstellung des Nutzers in Codex und bleibt.
