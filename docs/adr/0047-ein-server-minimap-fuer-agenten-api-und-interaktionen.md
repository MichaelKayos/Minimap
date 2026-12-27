# Ein Server `minimap` für Agenten-API und Interaktionsseiten

22. Dezember 2026 · Angenommen am 24. Dezember 2026. Entscheidung des Nutzers vom 22. Dezember 2026: Die beiden MCP-Server `minimap-interactions` und `minimap` werden zu einem Server `minimap` zusammengelegt, als Folgearbeit nach #280 (nicht darin) und bevor #315 in `main` geht. Ergänzt [ADR 0034](0034-agenten-api-nach-anwendungsfaellen.md) (Agenten-API) und [ADR 0045](0045-ein-modul-fuer-alle-cli-aufrufe.md) (Aufrufmodul). Die Interaktionsseiten haben keine eigene ADR; ihre Festlegungen zum Server stehen in [agent-driven-interactions, Entscheidungen](../../.scratch/agent-driven-interactions/specs/entscheidungen.md) Q22, Q75, Q90, Q92 und Q96. Diese ADR ersetzt Q22 und Q90 (eigener Server `minimap-interactions`) und ändert den Weg aus Q96 (eigener Server, eigenes Token); Q75 und Q92 (Einschalten je Ordner, Vorrang der Erweiterung) bleiben. Tickets: [agenten-zugriff/23 bis 29](../../.scratch/agenten-zugriff/issues/).

**Ausgangslage.** Eine Session aus Minimap kann heute zwei Server von Minimap bekommen. Beide sind das Programm der App mit `--minimap-mcp-server=<art>` (`src/shared/mcp/server-switch.ts`), aber sonst getrennt gebaut:

| | `minimap-interactions` (agent-driven-interactions, auf `main`) | `minimap` (Agenten-API, #280) |
| --- | --- | --- |
| Werkzeuge | eigene Liste `INTERACTION_TOOLS` (`create_interaction`, `wait_for_response` …, `src/shared/interactions/mcp.ts`) | aus dem Katalog `AGENT_OPERATIONS` (`view_show` …), Hülle `{ apiVersion, ok, result \| reason }` |
| Weg zur App | eigene Pipe (`LocalToolHost`, Präfix `minimap-interactions`) mit Gateway (`src/main/interaction-mcp/gateway.ts`) | lokale Tür (`MINIMAP_AGENT_DOOR`, eine Zeile JSON je Aufruf) vor dem Tor (`src/main/agent-api/gate.ts`) |
| Token | je Lauf, einmal eingelöst, an Umgebung, kanonischen Arbeitsordner, Principal, Session und Lauf gebunden; `lasting` und `bind` für `claude --bg` | je Session (`MINIMAP_AGENT_TOKEN`, `mma_`), an Agent, Session und Umgebung gebunden, bei jedem Aufruf geprüft; bei Claude nativ je Turn neu und mit dem Turn beendet (Ticket 21), in der Umgebung des Turns auch für die CLI `minimap` |
| Zugriff | Einschalten je Ordner (`interaction-settings.json`, Vorgabe `interactionsDefault`), Erweiterung `interactions` an | Stufen Aus, Ansicht, Sehen, Steuern; `access-pending` |
| Claude nativ | über stdin `mcp_set_servers`, Token im `env` des Eintrags, `--allowedTools` mit jedem Werkzeugnamen; wirkt auch unter `--safe-mode` | über `--mcp-config` mit `${MINIMAP_AGENT_TOKEN:-}`, `permissions.allow` `mcp__minimap__*`; unter `claudeSafeMode` gar nicht (ADR 0034, Folgen) |
| Terminal | `claude --bg`: eigene Datei für `--mcp-config` je Session in den App-Daten, mit Token, vor jedem Wecken neu geschrieben (`interaction-sessions.json`) | Terminals in der PTY: Token in ihrer Umgebung, `claude --bg` keines (Ticket 11); einen Server bekommen sie nur über die Projektdateien (agenten-zugriff/12, offen) |
| Codex | `config.mcp_servers` in `thread/start`/`thread/resume`, nur bei einem qualifizierten Server (agent-driven-interactions/41, 68), Status über `mcpServerStatus/list` | `-c mcp_servers.minimap.*` beim Start des App Servers, Werte über `env_vars` |
| Prüfung im `init` | eigener Zweig in `activities.ts` | eigener Zweig in `activities.ts` |

Zwei Server heißen zwei Prozesse je Session, zwei Tokens, zwei Allowlists, zwei Prüfungen im `init` und zwei Wege je Anbieter. Ticket [agenten-zugriff/20](../../.scratch/agenten-zugriff/issues/20-claude-nativ-bekommt-minimap-per-mcp-config.md) hätte einen dritten Weg für Claude nativ festgeschrieben. ADR 0034 hat schon „Ein Server `minimap`“ entschieden, `extensions` und `inbox` sollen später darin aufgehen; die Interaktionen nennt sie nicht.

**Entscheidung.**

- **Ein Server `minimap` aus dem Katalog der Agenten-API.** Die Werkzeuge der Interaktionsseiten werden Operationen des Katalogs (`src/shared/agent-api/`), mit Kennung `<bereich>.<verb>`, Valibot-Ein- und -Ausgabe, geschlossenen Gründen, Stufe und Wirkung. MCP-Werkzeug und CLI-Befehl entstehen wie für jede andere Operation daraus. Jeder Aufruf geht durch das eine Tor.
- **Kern-Erweiterungen tragen Operationen bei.** Eine Kern-Erweiterung erklärt ihre Operationen in `definePlugin`, wie ihre Ereignisse nach [ADR 0033](0033-ereignisse-gehoeren-ihrer-erweiterung.md); ihr Haupt-Teil gibt die Handler. Der Katalog ist die Vereinigung aus Kern und Erweiterungen. Ist die Erweiterung aus, global oder für den Ordner des Aufrufers (bei `interactions` die Wahl je Umgebung nach Q75, Q92), fehlen ihre Operationen in `tools/list` dieses Aufrufers, und ein Aufruf antwortet mit einem Grund statt zu laufen (`extension-off`, Entscheidung 4).
- **Ein Token je Session, Lauf als engerer Bereich.** Das Token je Session (`MINIMAP_AGENT_TOKEN`) ist das einzige Token einer Session gegenüber Minimap. Dass es mit dem Turn endet, gilt für Claude nativ schon (Ticket 21). Neu kommt aus dem Gateway hinzu, was es heute je Lauf festhält: der kanonische Arbeitsordner als Bereich (Scope) des Tokens und `lasting`/`bind` für Starts ohne bekannte Session. Ein Token kann so enger sein als die Session, nie weiter. Das einmalige Einlösen an der Pipe entfällt; das Tor prüft das Token bei jedem Aufruf. Für `claude --bg` gilt weiter: Token vor dem Start ohne Session, `bind` nennt sie nach, bis dahin wartet jeder Aufruf.
- **Ein Zustellweg je Anbieter, alle über das Aufrufmodul aus ADR 0045.**
  - Claude nativ bekommt `minimap` über stdin mit `mcp_set_servers`. Der Weg wirkt auch unter `--safe-mode`, und kein Token steht in einer Befehlszeile. `MINIMAP_AGENT_TOKEN` bleibt in der Umgebung des Turns, denn die CLI `minimap` braucht es; ob der Eintrag das Token selbst tragen muss oder der MCP-Prozess es aus der Umgebung des Turns erbt, misst agenten-zugriff/23. `--strict-mcp-config` mit leerer `--mcp-config` bleibt.
  - Terminal-Starts (`claude --bg`, Autopilot) bekommen `minimap` über eine eigene Datei für `--mcp-config` je Session in den App-Daten, die vor jedem Wecken nur ihren Inhalt ändert (Q96). Terminal-Sessions bleiben Pro-Modus: Der Server kommt hinzu, nichts wird eingeschränkt (kein `--strict-mcp-config`, keine Werkzeugliste).
  - Codex bekommt `minimap` über `config.mcp_servers` von `thread/start` und `thread/resume`, geprüft mit `mcpServerStatus/list`.
  - Diese Einträge sind Einträge des Aufrufkatalogs mit Rolle `protocol`; für den stdin-Eintrag braucht der Katalog eine neue Art (siehe Folgen).
- **Ein Prozess, eine Allowlist, eine Prüfung im `init`.** Je Session läuft ein MCP-Prozess (`--minimap-mcp-server=minimap`), der über die lokale Tür mit der App spricht. Claude nativ erlaubt `mcp__minimap__*` an einer Stelle. Der native Adapter prüft im `init` nur noch: Steht `minimap` dort, und nennt er nur Werkzeuge, die dieser Aufrufer bekommen darf? Die Fähigkeit `interactions` einer Session folgt daraus (Server verbunden und Operationen der Erweiterung vorhanden), nicht mehr aus einem eigenen Server.
- **Was bleibt.** Die Namen von Speicher und Einstellungen bleiben: `interactions.json`, `interaction-settings.json`, `interaction-components.json` und der Skill `minimap-interactions` (Q49). Der Server „studio“ bleibt intern (agenten-zugriff Q17); `extensions`, `inbox` und `work-contexts` sind nicht Teil dieser Entscheidung.

**Warum.**

- ADR 0034 will einen Server und einen Katalog; ein zweiter öffentlicher Server mit eigener Liste, eigenem Token und eigener Hülle widerspricht dem, sobald beide in `main` sind.
- Ein Token und ein Tor geben jedem Aufruf denselben Aufrufer und dieselbe Prüfung. Heute erkennt das Gateway einen Lauf, das Tor eine Session, und keiner weiß vom anderen.
- `mcp_set_servers` ist für Claude nativ der einzige gemessene Weg, der unter `--safe-mode` ankommt (agent-driven-interactions/05; Spike agentenwerkzeuge/01: `--safe-mode` lässt Server aus `--mcp-config` weg). Der Weg über `--mcp-config` mit `${VAR:-}` (Ticket 20) ist live nicht belegt.
- Ein Weg je Anbieter im Aufrufmodul macht in der Vorschau sichtbar, was eine Session bekommt, und hält Vorschau und Start gleich (ADR 0045).
- Ein Prozess je Session statt zwei spart Start, Speicher und eine Pipe.

**Verworfen.**

- **Zwei Server lassen und nur Token und Zustellung angleichen:** Werkzeuge, Hülle und Zugriff liefen weiter auseinander, und Fremde sähen zwei Server von Minimap.
- **`minimap-interactions` als zweiter Name desselben Prozesses:** zwei Einträge in jeder Konfiguration und Allowlist für einen Prozess.
- **Claude nativ über `--mcp-config` (Ticket 20):** geht unter `--safe-mode` verloren und hängt an der unbelegten Erweiterung von Variablen.
- **Werkzeuge einer abgeschalteten Erweiterung sichtbar lassen und nur abweisen:** widerspricht „Abgeschaltet … Seite, Knopf und Gäste sind weg“ (`docs/architecture.md`, Interaktionsseiten) und bläht `tools/list` in jedem Ordner auf.
- **Einmal eingelöstes Token je Lauf für alle Operationen:** Ein Neustart des MCP-Prozesses mitten im Lauf nähme der Session auch `view_show`; die Bindung an Ordner und Lauf leistet der Bereich auch ohne Einlösen.

**Folgen.**

- Die Agenten-API bekommt neue Operationen: `AGENT_API_VERSION` steigt in der Nebennummer. Die Werkzeugnamen der Interaktionen ändern sich (`mcp__minimap-interactions__create_interaction` wird `mcp__minimap__interactions_create`, Entscheidung 2); der Skill, `get_docs` und die Beispiele unter `.scratch/agent-driven-interactions/specs/mcp/` ziehen mit.
- Die Operationen der Interaktionen bekommen auch ein CLI-Gesicht (`minimap interactions …`), weil der Katalog beide Gesichter ableitet.
- Die lokale Tür muss lange Aufrufe tragen: `wait_for_response` wartet bis 30 s und lässt sich abbrechen (MCP `notifications/cancelled`). Heute ist die Tür eine Zeile hin, eine zurück; ob sie mehrere Aufrufe nebeneinander und einen Abbruch kann, klärt agenten-zugriff/23. Ändert sich ihr Rahmen, bekommt der Nachtrag zu ADR 0024 eine Ergänzung.
- `minimapMcpServer` berechnet `tools` heute einmal; `tools/list` hängt künftig vom Aufrufer (seiner Umgebung) ab. Ob Claude Code und Codex `notifications/tools/list_changed` beachten, ist nicht gemessen.
- Unter `claudeSafeMode` bekommt Claude nativ `minimap` künftig auch. Das kehrt den Satz in ADR 0034, Folgen („Die Einstellung `claudeSafeMode` … setzt ihn wieder, dann ohne `minimap`“) und `sessionServers().claude.enabled` um. _Widerspricht ADR 0034 an dieser Stelle; dort steht seit agenten-zugriff/29 ein Nachtrag._
- ADR 0045 kennt die Arten `flag`, `config`, `settings-key`, `env` und `rpc`. Die Steueranfrage auf stdin ist keine davon; der Aufrufkatalog braucht dafür eine Art (Vorschlag `stdin`, Rolle `protocol`, Token gekürzt in der Vorschau). cli-aufrufe/06 verlangt, dass die Einträge in `--mcp-config` Byte für Byte gleich bleiben; das gilt bis zur Migration hier und danach für den neuen Eintrag.
- Die Kern-Ausnahme `disarmInteractionSession` (ein Kern, der die Datei einer `--bg`-Session leert, wenn die Erweiterung aus ist) wird allgemein: Der Kern schreibt vor jedem Wecken die Datei des Servers `minimap`, ob mit oder ohne Interaktionen.
- Die Prüfung, ob ein Codex-Server die Interaktionen kann (`offeredBy`, qualifizierter Server), bleibt für die Fähigkeit `interactions`; der Server `minimap` selbst geht für Codex über die Thread-Konfiguration. Der heute funktionierende Weg über `-c` darf dabei nicht verloren gehen, bevor der neue belegt ist.
- Neue Zone für fallow nur, wenn die Beiträge der Erweiterungen eine brauchen; `src/main/interaction-mcp/` verliert Gateway, Pipe und Vorbereitung je Lauf und behält den Controller.
- `docs/breaking-changes.md` nennt die neuen Werkzeugnamen und das Ende von `minimap-interactions`.

**Migration.**

- **Gespeicherte Sessions aus `claude --bg`:** Ihre Datei für `--mcp-config` behält Pfad und Präfix (`session-…`), denn die Session hält den Pfad in ihren Startoptionen. Das nächste Wecken schreibt den Inhalt neu, mit `minimap` statt `minimap-interactions`. `interaction-sessions.json` wird weiter gelesen; sie zieht in eine allgemeine Datei um (Entscheidung 6).
- **Laufende Sessions beim Update:** Ein Turn von Claude nativ, ein App Server von Codex oder ein gestarteter `--bg`-Prozess behält bis zu seinem Ende den alten Server. Nach dem Update gibt es den Prozess `--minimap-mcp-server=interactions` nicht mehr; ein alter Eintrag startet dann ins Leere. Ein Wecken oder ein neuer Turn bekommt den neuen Eintrag.
- **Besitz in `interactions.json`:** Fragen gehören heute `claude:<Session>` oder `codex:<Session>` (Principal des Gateways). Der Aufrufer heißt künftig `minimap-agent` mit Session; die Zuordnung muss gespeicherte Fragen weiter ihren Sessions geben, ohne die Datei umzuschreiben, oder mit einer Migration nach `docs/howto/` und Wiederherstellungstest.
- **Tokens:** Kein Token wird gespeichert, also wird keines migriert. `MINIMAP_INTERACTIONS_PIPE`, `MINIMAP_INTERACTIONS_TOKEN` und `MINIMAP_INTERACTIONS_SKILL` fallen weg; was der Skill-Schalter steuert, geht in die Anweisung des Servers `minimap` (nur, wenn die Erweiterung für den Ordner an ist).
- **Allowlist:** `--allowedTools` mit `mcp__minimap-interactions__*` entfällt; `mcp__minimap__*` deckt alle Operationen. Die Ersatzkonten und Fakes, die Werkzeugnamen prüfen, ziehen mit.
- **Tests:** die E2E-Journeys `eigene-komponente-beantworten.e2e.mjs` (Job 02) und `interaktiv-darstellen.e2e.mjs` (Job 03) samt `job.md`, das Ersatzkonto `tests/e2e/build/mail-provider.ts` (`MINIMAP_E2E_INTERACTIONS`), `tests/support/interactions-mcp-entry.ts`, `tests/fakes/mcp-agent.ts`, `tests/fakes/codex-app-server.ts`, die Tests unter `tests/unit/main/interaction-mcp/`, `tests/unit/main/adapters/interactions-mcp/`, `tests/unit/main/adapters/claude-native/{interactions,interactions-support,output-servers}.test.ts`, `tests/unit/main/adapters/codex/{interactions,process}.test.ts`, `tests/unit/main/ipc/plugins/interactions/parts.{two-sessions,codex}.test.ts`, `tests/unit/main/sessions/new-session.interactions.test.ts`, `tests/unit/main/app/mcp-server-mode.platform.test.ts` und die Lint-Liste `tests/lint/core-glieder-erlaubt.ts`.
- **Doku:** `docs/architecture.md` (Interaktionsseiten, Agenten-API), `docs/electron-testing.md` („Agent mit MCP-Werkzeugen“), `docs/ereignisse.md`, `docs/howto/neue-kern-erweiterung.md` (Operationen beitragen), `docs/howto/neue-operation-der-agenten-api.md`, `GLOSSARY.md`, `.scratch/agent-driven-interactions/specs/mcp/README.md`, die Dokumentation hinter `get_docs` und der Skill.

**Entscheidungen des Nutzers (22. Dezember 2026, alle Vorschläge übernommen).**

1. **Reihenfolge zu #315:** (a). Katalog, Token und Interaktionen als Operationen (23 bis 26) bauen auf #280 auf; Zustellweg (27) und Abschalten (28) auf `feature/cli-aufrufe` oder nach dessen Merge.
2. **Werkzeugnamen:** Katalogschema (`interactions.create` → Werkzeug `interactions_create` …), keine Übergangsnamen.
3. **Stufe und Aufrufer:** nur eigene Sessions (`minimap-agent` mit Session), keine Rückfrage; das Einschalten je Ordner ist die Freigabe. Fremde Clients später mit eigener Entscheidung.
4. **Abgeschaltete Erweiterung:** neuer allgemeiner Grund `extension-off`; die neue `tools/list` beim nächsten Turn reicht, kein `list_changed`.
5. **Prozess-Neustart:** Ein neu gestarteter Prozess darf mit dem Token der Session weiterrufen.
6. **`interaction-sessions.json`:** zieht in eine allgemeine Datei der Server-Dateien je Session um, die alte wird einmal gelesen.
7. **Codex im Terminal:** bekommt `minimap` gleich mit, über `-c` im Startbefehl.
8. **Doppelt im Terminal:** Der eigene Eintrag von Minimap gewinnt vor dem aus `.mcp.json` des Projekts; wie Claude Code und Codex gleiche Namen auflösen, misst agenten-zugriff/23.
9. **Token in der Datei für `--mcp-config`:** nur der Name der Variablen (`${MINIMAP_AGENT_TOKEN:-}`), kein Token im Klartext; `claude --bg` bekommt das Token dafür in seine Umgebung. Belegt agenten-zugriff/23 die Erweiterung nicht, kommt die Frage zurück.

**Nachtrag nach der Messung (24. Dezember 2026, Nutzer).** [Ergebnis von agenten-zugriff/23](../../.scratch/agenten-zugriff/research/ein-server/ergebnis.md).

- **Zu 4:** Ändert sich die Liste der Werkzeuge mitten in einer Session, schickt der Server laufenden Terminal-Sessions von Claude `tools/list_changed`; den App Server von Codex startet Minimap vor der nächsten Nachricht neu und setzt die Unterhaltung mit `thread/resume` fort. Claude nativ braucht nichts, jeder Turn ist ein neuer Prozess.
- **Zu 8:** Gilt für Claude. Codex mischt gleichnamige Einträge Schlüssel für Schlüssel, und ein `url` im Projekt verhindert den Start. Der Eintrag für Projektdateien (agenten-zugriff/12) heißt deshalb `minimap-app`, nicht `minimap`. Minimap setzt bei Codex Token, Tür und `enabled` selbst.
- **Zu 9:** Eine Session aus `claude --bg` sieht die Umgebung des Aufrufs nicht. Die Datei je Session in den App-Daten trägt Token und Tür im Klartext, wie vorher bei `minimap-interactions`, und wird vor jedem Wecken neu geschrieben. Das Token gilt nur für diese Session.
- **Zu 7 (kein Unterschied zwischen Anbietern):** Auch Codex im Terminal erreicht die Interaktionsseiten. Es bekommt wie `claude --bg` ein dauerhaftes Token mit Lauf. Die Session-ID vergibt Minimap vor dem Start, darum ist das Token sofort gebunden; es steht in der Umgebung der PTY, die Befehlszeile nennt nur den Namen der Variablen, und es endet mit der PTY. Eine Antwort holt der Agent mit `interactions_wait` oder `interactions_responses`, Minimap schreibt nichts in das Terminal.

**Nachtrag aus der Umsetzung (24. Dezember 2026, unabhängige Review).** Ende des Tokens im Terminal: Läuft eine Session aus `claude --bg` nicht mehr, endet ihr Token, und ihre Datei nennt keinen Server mehr. Eine ruhende Session läuft noch und behält es. Das nächste Wecken vergibt ein neues; das alte gilt, bis das neue in der Datei steht.
