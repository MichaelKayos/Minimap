---
stage: verify
---

# 28: Server `minimap-interactions` abschalten und gespeicherte Sessions umziehen

**What to build:** Der Prozess `--minimap-mcp-server=interactions`, Pipe, Gateway, Vorbereitung je Lauf und die Variablen `MINIMAP_INTERACTIONS_*` fallen weg; gespeicherte Sessions aus `claude --bg` bekommen beim nächsten Wecken `minimap` in ihre Datei ([ADR 0047](../../../docs/adr/0047-ein-server-minimap-fuer-agenten-api-und-interaktionen.md), Migration).

**Type:** task

**Blocked by:** 27

**Status:** ready-for-agent

Offene Frage 6 der ADR (Name von `interaction-sessions.json`) vor dem Bau klären.

## Abnahmekriterien

- [x] Eine Session aus `claude --bg`, gestartet vor dem Update mit Datei für `minimap-interactions`, behält Pfad und Präfix ihrer Datei; das nächste Wecken schreibt `minimap` hinein (oder keinen Server, wenn aus), die Session läuft weiter und erreicht die Interaktionen.
  - Prüfung: critical · Wiederherstellung: Profil mit alter Datei und `interaction-sessions.json`, Wecken, Aufruf gelingt · manual
  - Beleg (ohne echtes `claude`): `tests/unit/main/ipc/plugins/interactions/update.test.ts`, `tests/unit/main/agent-api/session-server-files.test.ts` („Sessions mit einer Datei von minimap-interactions“)
  - Beleg: manuell 2026-12-24, Claude Code 2.1.355 (Haiku 5.5), Windows 11: Session unter `a708aa129` (`origin/main`) gestartet, unter `55827835a` mit demselben Profil geweckt; dieselbe Datei, jetzt mit `minimap`, und die Session las die Antwort über `interactions_responses`. Mit `minimap` aus: Datei ohne Server, die Session antwortete weiter.
- [x] Gespeicherte Fragen in `interactions.json` bleiben ihrer Session zugeordnet; ein Neustart der App verliert keine.
  - Prüfung: critical · Wiederherstellung mit Profil aus der alten Fassung · manual
  - Beleg: `update.test.ts` mit `fixtures/agent-driven-interactions/speicher/format-1.json`: Frage nach dem Update und nach einem weiteren Neustart bei ihrer Session, eine andere liest sie nicht. Der Besitzer `claude` samt Session-ID ist der, den die alte Vorbereitung für `claude --bg` schrieb (`principal: 'claude'` in `parts.ts` vor 27)
- [x] Die Ausnahme des Kerns (`disarmInteractionSession`) gilt allgemein für die Datei von `minimap`; der Behälter der Erweiterung braucht keinen Rückfall `interactionSessionsOff` mehr oder nennt, warum doch.
  - Prüfung: review · Fundstellen im Kern · manual
  - Beleg: `disarmInteractionSession` und `interactionSessionsOff` gibt es nicht mehr (Suche unter `src/` ohne Treffer); `createSessionServerFiles` liegt im Kern und schreibt beim Wecken eine Datei ohne Server, auch wenn die Erweiterung aus ist
- [x] `McpServerKind` kennt `interactions` nicht mehr; `src/main/adapters/interactions-mcp/`, Gateway und Vorbereitung je Lauf in `src/main/interaction-mcp/` sind entfernt, der Controller bleibt; ein alter Eintrag mit `--minimap-mcp-server=interactions` startet nicht ins Fenster der App.
  - Prüfung: standard · Test von `mcpServerKind` und Start mit altem Schalter · manual
  - Beleg: `tests/unit/shared/mcp/server-switch.test.ts`, `tests/unit/main/app/mcp-server-mode.platform.test.ts` (das gebaute Hauptprogramm endet mit dem alten Schalter mit Exit 1 und einer Meldung auf stderr); Ordner und Gateway entfernt
- [x] `docs/breaking-changes.md` nennt die neuen Werkzeugnamen, das Ende von `minimap-interactions` und die Folge für laufende Sessions beim Update.
  - Prüfung: review · Inhalt mit ADR 0047 vergleichen · manual
  - Beleg: Eintrag „Ein Server `minimap`; `minimap-interactions` endet“ mit Tabelle der Namen

## Comments

2026-12-24 (Umsetzung, Claude): Gebaut. Lokal belegt; CI, E2E und die Prüfung mit echtem Programm stehen aus.

Entscheidungen beim Bau:

- **Offene Frage 6 (Name der Datei):** nach der Empfehlung der ADR eine neue Datei mit allgemeinem Namen, `session-server-files.json`. `interaction-sessions.json` zählt, solange es die neue nicht gibt, und bleibt unverändert stehen: Eine ältere Fassung findet dort weiter die Sessions von vor dem Update. Ordner `interactions-tool` und Anfang `session-` bleiben, weil die Startoptionen alter Sessions diese Pfade nennen.
- **Alter Schalter:** `--minimap-mcp-server=<unbekannte Art>` ist eine Bitte um einen Server, nie um die App (`asksForMcpServer`): Exit 1 und eine Meldung auf stderr.
- **Zwischen Update und Wecken:** Der alte Server einer noch laufenden Session findet seine Pipe nicht mehr und antwortet `unavailable`; das nächste Wecken schreibt `minimap`.
- **Controller:** bleibt mit seiner Schnittstelle und den Namen seiner Werkzeuge (PR 343 baut darauf). Weg sind Gateway, Pipe, Vorbereitung je Lauf und die Option `ordered` der Pipe, die nur das Gateway brauchte.
- **Tests:** Was über Gateway und stdio lief, prüft jetzt den Controller und die Operationen im selben Prozess (`controller-conformance.test.ts`, `foreign-principals.test.ts`).

Prüfung mit echtem Programm (Kriterium 1), im Entwicklungs-Profil, nie in Sessions des Nutzers:

1. Eigener Profilordner `<P>` (leer) und Testordner mit Git. `npm run live` löscht sein Profil beim Beenden, und die Session nennt Pfade im Profil, darum beide Fassungen direkt starten: im Worktree von `main` `npx electron-vite dev -- --user-data-dir=<P>`. Testordner öffnen, `minimap` in den Einstellungen und Interaktionen für den Ordner an. Session-Art „Terminal“ (`claude --bg`), Prompt: „Lege mit `create_interaction` eine Auswahl aus zwei Optionen an und beende dann deinen Zug.“ Den Namen der Datei `<P>/interactions-tool/session-….json` und den Eintrag in `<P>/interaction-sessions.json` notieren. App beenden.
2. Im Worktree dieses PRs derselbe Befehl mit demselben `<P>`. Erwartet: Die Frage steht unter „Entscheidungen“.
3. Die Frage beantworten und die Session wecken (Nachricht: „Lies mit `interactions_list` und `interactions_responses` die Antwort.“). Erwartet: dieselbe Datei am selben Pfad, darin nur `minimap`; die Session nennt die Antwort.
4. Einstellungen › Agenten-API: `minimap` aus, Session erneut wecken. Erwartet: Datei ohne Server, die Session läuft weiter.
5. App neu starten: Die Frage ist noch da.
6. `npm run build`, dann `npx electron out/main/index.js --minimap-mcp-server=interactions`: Es öffnet kein Fenster und endet mit Exit 1.

2026-12-24 (Prüfung mit echten Programmen, Claude): Claude Code 2.1.355 mit Haiku 5.5, Windows 11, alt `a708aa129` (`origin/main`), neu `55827835a`, ein gemeinsames Profil.

- **1:** `create_interaction` lief; `session-ac2df467-….json` nannte nur `minimap-interactions`, dazu der Eintrag in `interaction-sessions.json`. Gestartet über den Vertrag des Fensters statt über den Dialog (Fehler A in Ticket 27).
- **2:** bestanden. Die Frage stand unter „Entscheidungen“.
- **3:** bestanden. Nach `claude stop` stand in der alten Datei kein Server, nach „Fortsetzen“ am selben Pfad nur `minimap`. Die Session nannte „Rot“.
- **4:** bestanden. `minimap` aus, geweckt: `"mcpServers": {}`, die Session antwortete, `interactions_responses` war weg.
- **5:** bestanden. Nach dem Neustart stand die Frage mit ihrer Session noch da.
- **6:** bestanden: `minimap-mcp-server: unknown-kind`, Exit 1. Geprüft mit der Ausgabe von `electron-vite dev`, nicht mit `npm run build`.
- **Eigene Session gestoppt:** Die Datei hatte 16 s nach `claude stop` keinen Server mehr.

**Beobachtung:** Endet eine Session, während Minimap zu ist (hier: App gleich nach `claude stop` beendet), behält ihre Datei Token und Tür, auch nach mehreren Neustarts. `endGone` (`src/main/agent-api/session-server-files.ts`) sieht nur Sessions mit einem Token aus diesem Prozess. Der Kopf der Datei verspricht das Gegenteil. Ob das alte Token noch gilt, ist nicht geprüft; die Tür wechselt je Start der App. Vorschlag: beim Start die gemerkten Einträge beendeter Sessions leeren.

Eine Session, die einen Neustart der App überlebt, bekommt bis zum Wecken `app-not-running`, auch wenn Minimap wieder läuft. Das ist die bekannte Grenze; das Wort führt den Agenten aber in die Irre („Minimap läuft gerade nicht“).
