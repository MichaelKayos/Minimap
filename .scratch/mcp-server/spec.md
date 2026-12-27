---
title: "MCP-Server"
description: "Minimaps eigene MCP-Server über einen lokalen HTTP-Endpunkt: in den Einstellungen starten, überwachen, verwalten und im Projekt einrichten."
epic: "integrations"
---

# MCP-Server

**Konzept nach dem Grilling vom 2026-12-18 · Grundlage für Clickdummy und Umsetzung**

- Entscheidungen: unten (Q1–Q21), festgehalten in [01](issues/01-adr-und-zusage-festhalten.md).
- Grundsatzentscheidung zu Projektdateien: [ADR 0028](../../docs/adr/0028-eigene-eintraege-in-projektdateien-von-agenten.md).
- Abhängigkeit: Der Server „extensions“ und die Einstellungsgruppe „Erweiterungen“ kommen mit PR #49 (Bereich `erweiterungen`, Branch `minimap/session-5704`). Gebaut wird erst nach dessen Merge (Q8).

## Problem und Ziel

Minimap bringt eigene MCP-Server mit, aber nur über stdio. Eine Session, die Minimap startet, bekommt sie per `--mcp-config`. Wer einen Agenten außerhalb von Minimap nutzt (Claude Code im eigenen Terminal, Codex, Gemini CLI), muss die Konfiguration von Hand kopieren. Dabei steht ein maschinenabhängiger Pfad zum Programm in der Konfiguration. Ob ein Server läuft, wer verbunden ist und was aufgerufen wurde, sieht der Nutzer nicht.

Ziel: In den Einstellungen gibt es eine Gruppe „MCP-Server“. Dort startet und stoppt der Nutzer einen lokalen HTTP-Endpunkt, sieht verbundene Clients und die letzten Aufrufe, schaltet Server ab und richtet sie mit einem Klick im Projekt ein. Die Einrichtung schreibt einen Eintrag in `.mcp.json`, den das Team teilen kann: ohne Pfad, ohne Token.

## Nicht im Umfang

- Fremde MCP-Server: Minimap verwaltet nur seine eigenen.
- `settings.json` und andere Einstellungen von Claude Code: bleiben unberührt.
- Hooks: keine.
- Der Server „studio“ wird nicht nach außen gegeben (Q2).
- Werkzeuge einzeln abschalten: später, Ticket [12](issues/12-werkzeuge-einzeln-abschalten.md).

## Ausgangslage

- **studio:** stdio-Server in `src/main/adapters/studio-tool/` (`server.ts`, `server-run.ts`, `host.ts`), Werkzeuge `report_result` und `check_*`. Jede Session bekommt ein einmaliges Token über `--mcp-config`. Nur intern.
- **extensions:** nur in PR #49 (`origin/minimap/session-5704`, `src/main/adapters/extension-tools/`). Das App-Programm startet mit `--minimap-mcp-server=extensions` und liest eine Freigabedatei (Pipe-Adresse und Token), die die App bei jedem Start neu schreibt. Ohne laufende App lautet der Grund `app-not-running`. Werkzeuge: `scaffold_extension`, `validate_manifest`, `build_extension`, `reload_extension`, `extension_status`, `describe_api`, `list_events` (erweiterungen Q35, Q36).
- **Inbox (`minimap-inbox`):** stdio-Programm (Node SEA) `inbox --environment <ordner>` mit eigenem Koordinator. Es läuft auch ohne App ([ADR 0020](../../docs/adr/0020-ein-koordinator-je-agent-inbox.md)) und hat 12 Werkzeuge (`src/main/adapters/inbox-stdio/`). Die Einrichtung außerhalb ist heute eine Fläche zum Kopieren und Prüfen: `src/renderer/src/components/agent-inbox/InboxConnections.vue` im Abschnitt „MCP und Verbindungen“ der Inbox-Einstellungen (`InboxSettings.vue:55`), gebaut von `src/main/ipc/routes/inbox-access.ts:63`.
- **Eigene Sessions:** Minimap startet `claude` mit `--strict-mcp-config` (`src/main/adapters/claude-provider/background-options.ts`). Damit liest Claude Code `.mcp.json` dort nicht.
- **SDK:** `@modelcontextprotocol/sdk` 1.32.2 bringt Streamable HTTP mit (`dist/esm/server/streamableHttp.js`).
- **Claude Code `.mcp.json`:** `{"mcpServers":{"<name>":{"type":"http","url":"…","headers":{…}}}}`. `${VAR}` und `${VAR:-default}` werden in `url` und `headers` ersetzt. Fehlt eine Variable ohne Vorgabe, warnt Claude Code und lässt den Text stehen. Projekt-Server muss der Nutzer einmal bestätigen. Doku: <https://code.claude.com/docs/en/mcp>.
- **Codex:** `[mcp_servers.<name>]` mit `url`, `bearer_token_env_var`, `http_headers`; Projektdatei `.codex/config.toml`, nur in vertrauten Projekten.
- **Gemini CLI:** `httpUrl` (Streamable HTTP) und `headers`; Projektdatei `.gemini/settings.json`.
- **Zusage:** `PRODUCT.md` „Restrained toward Claude Code: no hooks and no changes to the Claude configuration.“ und `docs/erweiterungs-api.md:178` (nur auf dem Branch von PR #49): „Keine Hooks, kein Eintrag in `.mcp.json`, keine Änderung an der Konfiguration von Claude Code.“ ADR 0028 fasst die Ausnahme.

## Entscheidungen (Grilling 2026-12-18)

- **Q1 Ein Endpunkt:** Ein lokaler HTTP-Endpunkt auf einem Port, ein Pfad je Server: `/mcp/extensions`, `/mcp/inbox`. Warum: Ein Port ist leichter zu prüfen, freizugeben und zu erklären als einer je Server.
- **Q2 Was nach außen geht:** `extensions` und `inbox`. `studio` bleibt intern und steht in den Einstellungen nur lesend. Warum: `studio` dient den Prototyp-Sessions mit einmaligem Token; außen hat er keinen Nutzen.
- **Q3 Lebensdauer:** Der Endpunkt ist ab Werk aus. Start und Stopp in den Einstellungen; Schalter „Mit der App starten“, Vorgabe aus. Er endet immer mit der App. Zustand als Wort: *aus*, *startet*, *läuft auf Port n*, *Port belegt*, *gestoppt*. Warum: Ein offener Port nur auf ausdrücklichen Wunsch; kein Dienst über das Beenden hinaus (ADR 0024).
- **Q4 Überwachung:** Zustand und Adresse des Endpunkts; verbundene Clients (Name aus `clientInfo`, seit wann, Zahl der Aufrufe); die letzten rund 200 Aufrufe je Server (Werkzeug, Zeit, Dauer, *ok* oder Grund). Keine Argumente, keine Inhalte. Nur im Speicher. Warum: Der Nutzer soll sehen, wer was tut, ohne dass Minimap Inhalte sammelt oder speichert.
- **Q5 Verwalten:** Ein Schalter je Server; Werkzeuge nur lesend; „Verbindungen trennen“; „Token erneuern“. Ein Schalter je Werkzeug kommt später (Ticket 12). Warum: Die nötige Kontrolle zuerst, die feine später nach Bedarf.
- **Q6 Eigene Sessions bleiben bei stdio:** Sessions, die Minimap startet, behalten `--mcp-config` und `--strict-mcp-config` über stdio, unabhängig vom Endpunkt. Der Endpunkt ist für Clients von außen. Warum: Eigene Sessions dürfen nicht von einem Schalter abhängen, und `.mcp.json` greift dort ohnehin nicht.
- **Q7 Ort:** Neuer Bereich `.scratch/mcp-server/` („MCP-Server“) im Epic `integrations`. In den Einstellungen eine eigene Gruppe „MCP-Server“ neben „Erweiterungen“. Warum: Der Endpunkt gehört keinem einzelnen Server, also keiner Seite eines anderen Bereichs.
- **Q8 Reihenfolge:** Spec und Tickets auf `docs/mcp-server` von `main`. Gebaut wird nach dem Merge von PR #49. Der Clickdummy darf auf `feature/erweiterungen` aufsetzen. Warum: `extensions` und die Gruppe „Erweiterungen“ gibt es erst mit PR #49.
- **Q9 Token:** Ein Token je Rechner in den Nutzerdaten (Datei mit Rechten 0600), nie im Repository. Der Projekteintrag trägt den Header `Authorization: Bearer ${MINIMAP_MCP_TOKEN}`. Minimap setzt die Variable für Terminals und Sessions, die es startet. Die Einstellungen zeigen eine Zeile zum Kopieren (`export MINIMAP_MCP_TOKEN=…` und die Form für PowerShell unter Windows). „Token erneuern“ macht alte Verbindungen ungültig. Warum: Der Eintrag lässt sich teilen, das Geheimnis bleibt auf dem Rechner.
- **Q10 Port:** Fester Port, Vorgabe 47615, änderbar. Projekt-URL `http://127.0.0.1:${MINIMAP_MCP_PORT:-47615}/mcp/<server>`. Ist der Port belegt, lautet der Zustand *Port belegt* (Grund `port-in-use`); kein automatisches Ausweichen. Warum: Ein geteilter Eintrag braucht eine feste Adresse; ein still gewechselter Port bräche ihn.
- **Q11 Dateien:** Zuerst `.mcp.json`. `.codex/config.toml` und `.gemini/settings.json` als eigene Tickets nach demselben Muster. Warum: Claude Code zuerst; die anderen folgen, wenn das Muster steht.
- **Q12 Nur HTTP im Projekt:** Projekteinträge sind nur HTTP. stdio bleibt als Fläche zum Kopieren für die eigene lokale Einrichtung und für die Inbox ohne App. Warum: Ein stdio-Eintrag hielte einen Pfad, der nur auf einem Rechner stimmt.
- **Q13 Einträge:** Namen `minimap-extensions` und `minimap-inbox`. Entfernen löscht nur diese und lässt den Rest der Datei Byte für Byte. Ein von Hand geänderter Eintrag: Diff zeigen und fragen, nie still überschreiben (Grund `entry-modified`). Zustand als Wort: *nicht eingerichtet*, *eingerichtet*, *abweichend*. Warum: Die Datei gehört dem Team; Minimap fasst nur an, was es selbst geschrieben hat.
- **Q14 Inbox-Fläche zieht um:** Der Abschnitt „MCP und Verbindungen“ der Inbox zieht in die neue Gruppe. Die Inbox-Einstellungen behalten einen Verweis dorthin. Warum: Ein Ort für alle Verbindungen nach außen.
- **Q15 Inbox über HTTP:** Läuft im Koordinator der App; solange die App läuft, ist sie nach ADR 0020 der Schreiber. Clients melden sich wie heute mit `register_agent` an. Der stdio-Weg ohne App bleibt unverändert. Ein Ticket prüft „ein Schreiber je Inbox“ mit HTTP und stdio gleichzeitig verbunden. Warum: ADR 0020 gilt weiter; HTTP ist nur eine weitere Verbindung zum selben Koordinator.
- **Q16 Sicherheit:** Bindet nur an `127.0.0.1`. Prüft `Host` und `Origin` (gegen DNS-Rebinding). Verlangt das Token, verglichen in konstanter Zeit. Kein CORS. Ohne gültiges Token 401 ohne Einzelheiten (Grund `unauthorized`). Warum: Ein lokaler Port ist von jeder Webseite im Browser erreichbar.
- **Q17 ADR:** Minimap schreibt in Projektdateien von Agenten nur seinen eigenen Eintrag, nur auf Klick, mit Diff vorher, wieder entfernbar. Das ergänzt `PRODUCT.md` (und `docs/erweiterungs-api.md:178`, sobald PR #49 gemergt ist). Hooks und `settings.json` von Claude bleiben unberührt. Warum: Die Einrichtung bricht die bisherige Zusage; die Ausnahme soll eng und festgehalten sein. Siehe [ADR 0028](../../docs/adr/0028-eigene-eintraege-in-projektdateien-von-agenten.md).
- **Q18 Ordner über HTTP:** Der Client nennt seinen Ordner im Header `X-Minimap-Folder: ${PWD}`. Nur Ordner, die als Umgebung offen sind, zählen; sonst Grund `folder-not-open`, und nichts wird geschrieben. Warum: Ein Endpunkt dient allen Fenstern; der Ordner muss vom Client kommen, und Minimap handelt nur, wo der Nutzer zusieht. Nachtrag 2026-12-18 (Entscheidung „Hinweis im Abschnitt“): Unter Windows ist `PWD` in PowerShell und cmd meist nicht gesetzt; Claude Code und Gemini CLI lassen `${PWD}` dann wörtlich stehen, Codex lässt den Header weg (`folder-missing`). Kommt eine nicht erweiterte Variable an (`${NAME}` oder `${NAME:-…}`), antwortet der Endpunkt `folder-unexpanded` statt `folder-not-open`; die Einträge bleiben, und der Abschnitt *Im Projekt* nennt unter Windows in einer Zeile, wie man `PWD` setzt. Nachtrag 2026-12-18 (Entscheidung „Umgebung, Unterordner, Worktrees“): Es zählt nicht nur der genaue Ordner einer offenen Umgebung, sondern nach dem Auflösen (`realpath`) auch jeder Ordner darin und jeder Ordner in einem Git-Worktree desselben Repositorys wie eine offene Umgebung (derselbe gemeinsame Git-Ordner, etwa `.claude/worktrees/x` oder ein Geschwister-Checkout); sonst `folder-not-open`. Gemeint ist dann die offene Umgebung, zu der der Ordner gehört: „extensions“ fragt nach ihrer Erweiterung, die Inbox verbindet mit dem Checkout des Ordners, und der Koordinator ordnet einen Worktree wie über stdio über den bestätigten Stamm zu (ohne ihn `conflict`, nichts wird geschrieben). Warum: Agenten starten oft in einem Worktree oder Unterordner und schicken dessen Pfad als `${PWD}`.
- **Q19 Aufbau der Gruppe:** Abschnitte von oben nach unten:
  1. *Endpunkt*: Zustand, Start/Stopp, „Mit der App starten“, Port, Token kopieren und erneuern.
  2. *Server*: eine Zeile je Server mit Schalter, Zustand, Clients und Aufrufen; aufklappbar Werkzeuge und letzte Aufrufe.
  3. *Im Projekt*: je Datei Zustand und „Einrichten …“/„Entfernen …“ mit Diff-Dialog; für die Umgebung des Fensters; nur mit offenem Ordner.
  4. *Ohne laufende App (stdio)*: die heutige Fläche der Inbox zum Kopieren und Prüfen, zugeklappt.

  Einzelheiten klärt der Clickdummy ([02](issues/02-clickdummy-gruppe-mcp-server.md)). Warum: Vom Allgemeinen (läuft es?) zum Besonderen (was steht im Projekt?).
- **Q20 Ruhe:** Kein Zeichen außerhalb der Einstellungen: kein Wort in der Statusleiste, keine Benachrichtigungen. Ausnahme: *Port belegt* beim Start der App einmal als ruhiger Hinweis. Warum: Der Endpunkt ist Infrastruktur; nur ein Fehler, den der Nutzer sonst nicht sähe, wird gemeldet.
- **Q21 Tickets:** wie unten.

## Entscheidungen aus dem Clickdummy (2026-12-18)

Abgenommen: [prototype/einstellungen/](prototype/einstellungen/README.md), Ticket [02](issues/02-clickdummy-gruppe-mcp-server.md).

- **Q22 Kein Hinweistext unter *Im Projekt*:** Der Diff zeigt `${MINIMAP_MCP_TOKEN}`, die Zeile zum Kopieren steht im *Endpunkt*. Warum: nichts Erklärendes in der Oberfläche.
- **Q23 Ohne offenen Ordner:** Die Überschrift *Im Projekt* bleibt mit der Zeile „Kein Ordner offen“. Warum: gleicher Aufbau, der Grund steht als Wort da.
- **Q24 Token gekürzt:** Auf dem Bildschirm gekürzt (`mm_7Qf2••••`), kopiert vollständig. Warum: sicher bei Bildschirmfotos und geteiltem Bildschirm.
- **Q25 „Verbindungen trennen“ je Server**, in seinen Details; alle zugleich trennt „Token erneuern“.
- **Q26 Port nur im gestoppten Zustand änderbar;** ein ungültiger Wert zeigt eine rote Zeile. Warum: kein stiller Neustart.
- **Q27 Farben:** *läuft* fett, nicht blau (Blau gehört den Sessions, `DESIGN.md`); rot nur *Port belegt* und *fehlgeschlagen*; eine Ablehnung wie „Ordner nicht offen“ fett, nicht rot.
- **Q28 stdio-Abschnitt:** Nur die MCP-Konfiguration (Kopieren, Prüfen) zieht um; die Liste „Zugriffe“ bleibt in den Inbox-Einstellungen.
- **Q29 Gefährliche Knöpfe:** „Ersetzen“ eines abweichenden Eintrags (Diff Zeile für Zeile) und „Entfernen …“ sind als gefährliche Aktion gestaltet.

## Gründe (geschlossene Mengen)

- Endpunkt: `port-in-use`, `bind-failed`.
- Anfrage: `unauthorized` (401), `forbidden-host`, `forbidden-origin` (403), `server-disabled`, `unknown-server` (404).
- Werkzeug: `folder-not-open`, `folder-missing` (kein Header), `folder-unexpanded` (Header als nicht erweiterte Variable, Q18).
- Projektdatei: `folder-not-open`, `entry-modified`, `file-invalid`, `file-changed`.

Die Tickets legen die Mengen im Vertrag fest; die Liste hier ist der Startpunkt.

## Tickets

| Nr. | Ticket | Hängt an |
|---|---|---|
| 01 | [ADR und Zusage festhalten](issues/01-adr-und-zusage-festhalten.md) | |
| 02 | [Clickdummy der Gruppe „MCP-Server“](issues/02-clickdummy-gruppe-mcp-server.md) | |
| 03 | [HTTP-Endpunkt: Sicherheit, Port, Token, Lebensdauer](issues/03-http-endpunkt.md) | erweiterungen/17 |
| 04 | [Server „extensions“ über HTTP](issues/04-extensions-ueber-http.md) | 03, erweiterungen/17 |
| 05 | [Inbox über HTTP im Koordinator der App](issues/05-inbox-ueber-http.md) | 03 |
| 06 | [Überwachung: Clients und Aufrufe](issues/06-ueberwachung-clients-und-aufrufe.md) | 03 |
| 07 | [Einstellungsgruppe „MCP-Server“](issues/07-einstellungsgruppe-mcp-server.md) | 02, 03, 06, erweiterungen/07 |
| 08 | [Einrichtung in `.mcp.json`](issues/08-einrichtung-mcp-json.md) | 03, 07 |
| 09 | [Inbox-Fläche in die Gruppe umziehen](issues/09-inbox-flaeche-umziehen.md) | 07 |
| 10 | [Einrichtung in `.codex/config.toml`](issues/10-einrichtung-codex.md) | 08 |
| 11 | [Einrichtung in `.gemini/settings.json`](issues/11-einrichtung-gemini.md) | 08 |
| 12 | [Werkzeuge einzeln abschalten](issues/12-werkzeuge-einzeln-abschalten.md) | 07 |
| 13 | [Leerer `.codex`-Ordner nach fehlgeschlagener Einrichtung](issues/13-leerer-codex-ordner-nach-fehlschlag.md) | 10 |
