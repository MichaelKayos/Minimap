# Ein Vertrag über jede Verbindung, der Kern bleibt im Hauptprozess

Entschieden im Grilling vom 15. Dezember 2026 (Q1–Q23, unten). Plan: [Kern und Client](../../.scratch/architecture/specs/kern-und-client.md). Research: [Zusammenfassung](../../.scratch/architecture/research/kern-und-client/zusammenfassung.md). Maßstab ist der offene PR #49 (Bereich `erweiterungen`, ADR 0021 „Eine Plugin-API für Kern und Nutzer“, noch nicht in `main`). Ergänzt [ADR 0014](0014-ausgaben-und-ereignisse-als-schemas.md) und [ADR 0015](0015-hauptprozess-als-duenne-schicht.md); [ADR 0001](0001-electron-statt-tauri.md) gilt weiter.

**Ausgangslage.** Minimap ist innerhalb der App schon API-first. Aller Verkehr zwischen Oberfläche und Hauptprozess geht über den Vertrag in `src/shared/contract/` (Valibot, ADR 0002 und 0014). Die Oberfläche baut ihr `window.minimap` mit `createApi(transport)` aus einem schmalen `Transport`, dessen Zusagen eine Konformitätssuite prüft (`tests/unit/shared/contract/transport-conformance.ts`). Die Routen kennen nur den Port `Page` (`src/main/ports/page.ts`: `id`, `send`, `isDestroyed`, `isCrashed`, `isLoading`), nicht `WebContents`. Electron steht nur in `src/main/app/` und `src/main/adapters/electron/`.

Was fehlt, damit etwas anderes als ein Fenster Client sein kann:

- **Absender heißt Fenster.** `Page` ist strukturell schon eine Verbindung. Was daran hängt, meint aber ein Fenster: Der Bereich je Seite (`WindowScope`, `src/main/page/window-scope.ts`) endet an Ereignissen von `WebContents` (`destroyed`, `render-process-gone`, `did-navigate`), das Fenster-Register ordnet einer Seite ihre Umgebung zu (`environmentOf`), und manche Routen brauchen wirklich ein Fenster (Fokus, Kontextmenü, Systemdialog, Studio-Browser). Gezählt: 633 Stellen mit `sender` in 49 Dateien unter `src/main`, fast alle in `src/main/ipc/routes/`, davon nur `id` (14×) und `isDestroyed` (18×) als Zugriffe auf das Objekt selbst.
- **Der Router hängt an `ipcMain`.** `RouterIpc` (`src/main/ports/app-shell.ts`) hat die Form von `ipcMain`, und `isAppFrame` (`src/main/ipc/sender.ts`) prüft Rahmen und Adresse eines Fensters. Einen zweiten Weg in den Router gibt es nicht.
- **Kein Schutz außer „ist ein Fenster der App“.** Ein Weg, der Shells starten und Agenten steuern kann, braucht für alles andere eine eigene Berechtigung.

PR #49 braucht davon genau eines: Die Haupt-Teile der Nutzer-Erweiterungen laufen in einem gemeinsamen Erweiterungs-Host (`utilityProcess`, Q12) und reden per MessagePort mit dem Hauptprozess, geprüft mit denselben Schemas auf beiden Seiten (Q20, erweiterungen/12). Ein solcher Host ist ein Client ohne Fenster. Mehrere Clients je Session, Fernzugriff oder Sessions, die die App überdauern, verlangt PR #49 nicht.

**Entscheidung.**

- **Prozessmodell: Der Kern bleibt im Hauptprozess von Electron.** PTYs, Sessions, Agent-Provider, SQLite, Wächter und Board bleiben, wo sie sind; kein eigener Kern-Prozess, kein Daemon. Clients sind die Fenster (wie heute), der Erweiterungs-Host aus PR #49 und später, falls ein Grilling es will, ein lokaler Client wie die CLI. Neue Prozesse entstehen nur als Clients oder als Helfer hinter einem Port (wie der PTY-Helfer unter Windows, ADR 0008).
- **Eine Verbindung statt einer Seite.** Ein neuer Port `Connection` in `src/main/ports/connection.ts` ersetzt `Page` als Absender jeder Route: `id: ConnectionId` (Marke, Text, vom Kern vergeben), `kind: 'window' | 'extension-host' | 'local'`, `send(channel, value)`, `isClosed()`. `Page` bleibt als `WindowConnection` (`kind: 'window'` plus `isCrashed`, `isLoading`, die Nummer des Fensters). Der Bereich je Verbindung (`ConnectionScope`) ist der heutige `WindowScope` ohne Electron: Er endet, wenn die Verbindung schließt; `reloading` gibt es nur bei Fenstern. Besitz (Terminals, Abos, Vorschau-Tickets, Grenzen je Absender) hängt am Bereich, wie heute. Wem eine Umgebung zugeordnet ist, sagt das Register der Verbindungen: bei einem Fenster das Fenster-Register, beim Erweiterungs-Host der Ordner im Aufruf (Q15), bei einem lokalen Client der `hello`.
- **Was ein Client darf, steht im Vertrag.** Ein Eintrag bekommt optional `clients` (Vorgabe: nur `window`). Der Router prüft vor dem Handler zuerst die Art der Verbindung gegen `clients`, dann die Eingabe; sonst `refused` mit Art, kein Handler läuft. Freigeschaltet für den Erweiterungs-Host wird nur, was API v1 aus PR #49 braucht (Q21: Dateien lesen und `update` mit `expect`, Sessions lesen und über „Neue Session“ starten, Tickets lesen und über `writeTicket` schreiben, Einstellungen, Daten). Session-Terminals (`terminal.*`, `shell.*`) bleiben `window`. Damit ist die Sicherheitsgurt-Regel „kein Schreiben in Session-Terminals“ (Q6) für Haupt-Teile eine Prüfung des Routers, nicht nur eine Lücke in der API. Für Renderer-Teile im Fenster ändert sich nichts (PR #49, getragenes Risiko).
- **Transport und Protokoll: dieselben Zusagen, ein geordneter Strom je Verbindung.** Der Router bekommt eine Naht `ConnectionIpc` neben `RouterIpc`: Ein Adapter meldet Verbindungen an und liefert je Verbindung Rahmen in der Reihenfolge des Eingangs. Die Rahmen sind Daten, ohne Electron (`src/shared/contract/frames.ts`):
  - `hello { protocol, build, token? }` vom Client, `welcome { connection, boot }` vom Kern (`boot` wie heute `Transport.boot`: Host und Sprache);
  - `req { id, channel, input }` → `res { id, output }` oder `err { id, error }` (`error` ist der markierte Text aus `ipcError`, wie heute);
  - `msg { channel, input }`, `evt { channel, value }`.

  Ein Strom je Verbindung (MessagePort, später ein Socket) hält von selbst „Anfragen und Nachrichten in der Reihenfolge der Aufrufe“ und „ein Ereignis vor der Antwort kommt vor der Antwort“, die Zusagen aus `client.ts`: Der Kern schreibt Ereignisse und Antworten in den Strom in der Reihenfolge, in der sie entstehen. `protocol` ist eine Zahl; `build` muss dem Kern gleichen, weil der Vertrag vor einer öffentlichen Veröffentlichung kein Versprechen hat (wie Q27 in PR #49). Der erste Adapter ist **MessagePort** (`MessageChannelMain`, unter `src/main/adapters/electron/`), für den Erweiterungs-Host. Seine Clientseite ist ein `Transport` in `src/shared/contract/` und besteht dieselbe Konformitätssuite.
- **Terminaldaten bleiben Text.** `terminal.data` bleibt `string` (Tauri-Bereitschaft: „Terminal-Daten als Bytes statt Text“ verworfen). Über MessagePort gehen sie ohnehin nicht, weil Terminals `window` bleiben. Für einen späteren Socket gilt: Ereignisse von `terminal.data` je Session und Zeitscheibe zusammenlegen (wie `terminal-output.ts` heute) und die Flusskontrolle der Shells (`output-flow.ts`, Quittung `shell-acked`) auch für Session-Terminals einschalten, sobald ein Client hinter einem Socket hängt. Ein langsamer Client bremst nur seine eigenen Terminals.
- **Auth.**
  - Fenster: wie heute (`fromAppWindow`: Hauptrahmen, Adresse der App, Fenster bekannt).
  - Erweiterungs-Host: Die Berechtigung ist der Port selbst. Der Hauptprozess legt das Kanalpaar an und gibt eine Seite nur an den Prozess, den er gestartet hat; es gibt keinen Listener, also keine Adresse, an die sich ein Fremder hängen könnte. Kein Token.
  - Lokaler Client (nur nach einem Grilling, siehe Folgen): Unix-Socket in einem Ordner mit `0700` unter den App-Daten, Datei `0600`; unter Windows eine Named Pipe mit einer DACL nur für den angemeldeten Nutzer. Dazu ein Token (32 Byte, zufällig, in einer Datei `0600`, je Start neu), geprüft im `hello` mit einem Vergleich in konstanter Zeit; ohne gültiges `hello` innerhalb einer Frist schließt der Kern die Verbindung. Kein TCP im ausgelieferten Build. Für `dev:web` gegen das echte Backend ein WebSocket nur im Entwicklungsbuild, nur auf `127.0.0.1` mit zufälligem Port, mit Prüfung von `Origin` und `Host` (gegen DNS-Rebinding) und dem Token in der ersten Nachricht statt in der Adresse (sonst steht er im Protokoll). Fernzugriff ist kein Ziel.
- **Lebenszyklus und Wiederverbinden.** Das Beenden (`createQuit`, `src/main/app/lifecycle.ts`) bleibt: Kern und Fenster enden zusammen, Clients ohne Fenster enden mit. Eine geschlossene Verbindung beendet ihren Bereich, wie heute ein geschlossenes Fenster. Wiederverbinden ist eine neue Verbindung: Der Client liest den Stand mit Anfragen neu, `follow` und `poll` schicken beim Abo ohnehin zuerst den Stand. Stürzt der Erweiterungs-Host ab, endet seine Verbindung und mit ihr alles, was er abonniert hat; der Neustart ist eine neue Verbindung (PR #49 Q23). Sessions überdauern die App schon heute: Sie gehören dem Hintergrunddienst von Claude Code (`claude --bg`, `claude attach`), und `claude attach` zeichnet den Bildschirm beim Anhängen neu. Shells überdauern nur das Neuladen eines Fensters (terminal/48, Puffer `terminal-replay.ts`), nicht das Beenden der App (ADR 0018). Daran ändert dieser ADR nichts.
- **Was nur mit Electron geht, bleibt im Hauptprozess und `window`.** Fenster, Menüs (`MenuHost`), Tray, Systemdialoge (`message-box`), Zwischenablage, Ziehen von Dateien aus dem System (`webUtils.getPathForFile` im Preload), Schemas `app://` und `minimap-preview://` (ADR 0018), das Design-Studio mit `WebContentsView` und CDP (ADR 0020, Design-Studio), Berechtigungen und Gesundheit der Seiten (`page-guards.ts`, `page-health.ts`), Diagnose mit `contentTracing`, Selbst-Aktualisieren (ADR 0020, electron-updater) und der PTY-Helfer unter Windows (`utilityProcess`, ADR 0008). Ein Eintrag dafür hat `clients` nicht gesetzt, also `window`.
- **Lint-Zonen.**
  - `.fallowrc.jsonc`: keine neue Zone für den Kern. `src/shared/contract/frames.ts` und die Clientseite der Transporte bleiben in `shared` (ohne Node, ohne Electron). Der Erweiterungs-Host aus PR #49 bekommt eine eigene Zone (`extension-host`, `src/extension-host/**`), die nur `shared` importiert; nichts importiert sie.
  - `.fallowrc.main.jsonc`: Das Register der Verbindungen und der Bereich je Verbindung bleiben in `src/main/page/` (keine Funktion, jede Datei importierbar); der Ordner bekommt später einen passenderen Namen, nicht in diesem Schritt (Ratsche in `eslint-suppressions.json`). Ein Ordner `src/main/connections/` mit Zone entsteht erst mit dem lokalen Client (`hello`, Token, Register).
  - `eslint.config.js`: `allowedModules.electron` bleibt, wie es ist; `MessageChannelMain` steht im Adapter unter `src/main/adapters/electron/`. `process.parentPort` (Electron, im `utilityProcess`) nur im Einstieg des Erweiterungs-Hosts (`allowedCalls`). Ein WebSocket-Paket nur in seinem Adapter (`allowedModules.ws`), auch in Tests.
- **Tests.**
  - Die Konformitätssuite der Transporte (`transport-conformance.ts`) läuft für jeden Clienttransport (Electron, MessagePort, später Socket).
  - Neu: eine Konformitätssuite für die Serverseite (`ConnectionIpc`): Reihenfolge, markierte Fehler, unbekannter Kanal, Schließen beendet den Bereich, kein Rahmen vor `welcome`.
  - Ein Rundlauf mit echtem Router und echtem `createApi` über ein `MessageChannel` von Node, mit `checkOutgoing` für jedes Ergebnis.
  - Eine Tabelle über den ganzen Vertrag: Jeder Eintrag ohne `clients` ist für `extension-host` und `local` verweigert (Unit-Test, kein Handler läuft).
  - Für den lokalen Client: falsches oder fehlendes Token, Frist für `hello`, falsche `Origin`, Rechte von Ordner und Socket (Unix).
  - E2E: die abstürzende Probe-Erweiterung aus erweiterungen/12; für den Socket später ein Rauchtest `dev:web` gegen das echte Backend unter Linux.

**Warum.**

- PR #49 braucht einen zweiten Client ohne Fenster und eine Prüfung auf beiden Seiten des Ports. Beides deckt die Verbindung mit `clients` und der MessagePort-Adapter. Ein eigener Kern-Prozess oder ein Daemon bringt PR #49 nichts.
- Das Überdauern der Sessions, der Hauptgrund für einen Daemon bei Werkzeugen wie herdr, liefert Claude Code schon. Ein Daemon von Minimap daneben wäre ein zweiter Besitzer derselben Sessions. Das widerspricht „nie zwei Prozesse, die in eine Session schreiben“ (`src/main/sessions/CLAUDE.md`) und der Zurückhaltung gegenüber Claude Code.
- Die Routen kennen schon nur einen Port. Der Schritt zur Verbindung ist darum klein und mechanisch. Die echte Arbeit steckt im Bereich, im Register und in der Prüfung der Art, nicht in den 633 Stellen.
- Ein Strom je Verbindung erfüllt die Reihenfolge aus `client.ts`, ohne dass ein Transport selbst einreihen muss.
- Die Berechtigung über den Port statt über einen Listener lässt dem Erweiterungs-Host keine Angriffsfläche von außen.
- Rex und herdr (Research) brauchen einen Server, weil sie selbst PTYs und Agent-Sessions besitzen und Clients auf dem Telefon oder über SSH bedienen. Übernommen ist, was ohne Server trägt: Handshake mit Version, Schutz über Dateirechte und nur lokal, heikle Einträge nur für bestimmte Clients, lieber trennen als Ereignisse auslassen, ein schreibender Besitzer je Terminal. Nicht übernommen sind ihre Hooks in Claude Code.

**Verworfen.**

- **Kern als eigener Prozess** (`utilityProcess` oder Node), Electron als dünne Hülle: verdoppelt den Weg jeder Anfrage, braucht den PTY-Helfer unter Windows ohne Electron (ADR 0008) und einen zweiten Weg für alles, was nur mit Electron geht. Wiedervorlage, wenn ein Absturz im Kern messbar die Fenster mitnimmt oder ein Grilling „Kern ohne Electron“ beschließt.
- **Daemon** mit Sessions über das Beenden der App hinaus, mehreren Clients je Session und Fernzugriff (wie herdr): siehe Warum. Wiedervorlage nur, wenn Shells das Beenden überdauern sollen oder ein Fernzugriff gewollt ist; dann zuerst `@xterm/headless` und Serialisieren statt Rohpuffer (`terminal-replay.ts`).
- **gRPC oder HTTP mit Codeerzeugung:** Der Vertrag ist schon das Schema; Valibot an beiden Enden reicht, und das Vertrags-Manifest mit Codeerzeugung steht in der Tauri-Bereitschaft unter „Bewusst nicht jetzt“.
- **Direkter MessagePort zwischen Fenster und Erweiterungs-Host** für `ext.<id>.*`: spart einen Sprung, verliert aber die eine Stelle, die die Art der Verbindung prüft und die Verbindung des Fensters kennt. Erst nach einer Messung (Q14).
- **Token in der Adresse des WebSockets:** steht in Protokollen und im Verlauf.

**Folgen.**

- `Page` in den Routen wird `Connection`; was ein Fenster braucht, nimmt `WindowConnection` und ist im Vertrag `window`. Der Übersetzer zeigt jede Route, die mehr annimmt, als sie bekommt.
- Ein neuer Eintrag im Vertrag ist für andere Clients gesperrt, bis er `clients` nennt. Die Sperre ist die Vorgabe.
- Der lokale Client (Socket mit Token) wird nur gebaut, wenn das Grilling der CLI ([the-minimap-cli](../../.scratch/the-minimap-cli/spec.md)) einen Live-Zugriff auf die laufende App will. Bis dahin höchstens als Schalter im Entwicklungsbuild für `dev:web`.
- `autopilot-ohne-fenster/01` (Autopilot ohne Fenster) löst der Tray aus ADR 0025: Ein verborgenes Fenster zählt als offener Ordner; Sessions, die der Autopilot startet, gehören weiter Claude Code.

**Grilling vom 15. Dezember 2026.** Alle Vorschläge angenommen:

- Q1 Kern im Hauptprozess, kein eigener Kern-Prozess, kein Daemon. Der „Kern-Server“ ist der Hauptprozess, die Fenster verbinden sich mit ihm (Q7).
- Q2 Betrieb ohne Fenster über den Tray im laufenden Prozess; Beenden beendet alles. Regeln dazu: [ADR 0025](0025-schliessen-legt-das-fenster-in-den-tray.md) (Q7–Q13, Q17–Q20).
- Q3 Die CLI arbeitet zuerst ohne laufende App über dieselben Module; Live-Zugriff ist ein eigenes Grilling (architecture/116).
- Q4 `clients` je Eintrag als Erlaubnisliste, Vorgabe `window`.
- Q5 `terminal.*` und `shell.*` nie für andere Clients; eine Ausnahme bräuchte einen eigenen ADR.
- Q6 Der MessagePort ist die Berechtigung des Erweiterungs-Hosts; Grenze gegen Versehen, nicht gegen bösartige Erweiterungen (ADR 0021 aus PR #49).
- Q14 `ext.<id>.*` aus dem Renderer-Teil geht über den Hauptprozess (Fenster → Kern → Erweiterungs-Host); ein direkter Port erst nach einer Messung. Weicht von PR #49 Q20 ab.
- Q15 Jeder Aufruf des Erweiterungs-Hosts nennt seinen Ordner; der Kern prüft, dass ein Fenster ihn zeigt (auch verborgen) und die Erweiterung dort vertraut ist. Bei weitergereichten Aufrufen setzt der Kern den Ordner des Fensters.
- Q16 Spike architecture/117 ruht; architecture/118 wartet auf architecture/116. Kein TCP im ausgelieferten Build.
- Q22 Reihenfolge: erweiterungen/02 → architecture/112 → architecture/113 → erweiterungen/03–05 → architecture/114 → architecture/115 → erweiterungen/12; Tray daneben.
- Q23 Sichtbarkeit eines Tokens für Agenten, Gleichheit von `build` zwischen CLI und Kern und alles zum Socket bleiben offen in architecture/116.

## Nachtrag vom 16. Dezember 2026: Gateway des Studios, weitere Entscheidungen

**Korrektur.** Der Abschnitt „Auth“ ging davon aus, dass Minimap keinen Weg von außen hat. Das stimmt nicht: Das Design-Studio betreibt eine Pipe mit einem Token je Start und Grant (Umgebung, Arbeitsordner, Session, Einlösefrist), das eine Verbindung einmal einlöst; danach ist die Verbindung die Berechtigung, Abweisungen haben einen Grund aus `STUDIO_REFUSALS` (`src/main/studio/tool-gateway.ts`, design-studio/24). Darüber sprechen MCP-Werkzeuge in Claude-Sessions mit der App. **Entscheidung (Q45):** architecture/118 baut auf diesem Muster auf, statt ein zweites zu erfinden; ob es ein gemeinsamer Listener wird, entscheidet architecture/116.

**Im selben Grilling entschieden, an anderer Stelle festgehalten:**

- Q24–Q31 Systemmonitor: [`.scratch/systemmonitor/spec.md`](../../.scratch/systemmonitor/spec.md).
- Q29, Q32–Q35 12-Factor: [docs/twelve-factor.md](../twelve-factor.md).
- Q37–Q42 Ein Terminal-Modell: [ADR 0026](0026-ein-terminal-modell.md).
- Q44 Reihenfolge: Tray, terminal/73 und architecture/119–120 sofort; dann das Terminal-Modell (terminal/74, 76, 77, 78, 79, daneben 75 unter Windows); der Systemmonitor auf `tree()`; architecture/112 erst nach terminal/77 und PR #49; architecture/121–122 nach dem Terminal-Modell.


## Nachtrag vom 18. Dezember 2026: Der MCP-Endpunkt als bewusste Abweichung

Der Abschnitt „Auth“ schloss TCP im ausgelieferten Build aus („Kein TCP im ausgelieferten Build“, Q16), und das Token des lokalen Clients sollte je Start neu sein. Der MCP-Endpunkt (Bereich `mcp-server`, [Spec](../../.scratch/mcp-server/spec.md) Q1, Q9, Q16) weicht davon bewusst ab:

- **TCP auf `127.0.0.1`.** Der Endpunkt bindet nur an `127.0.0.1` (nie `0.0.0.0` oder `::`), mit festem Port (ab Werk 47615, in den Einstellungen änderbar), und nimmt nur Anfragen mit passendem `Host` (`127.0.0.1:<port>` oder `localhost:<port>`, gegen DNS-Rebinding) und ohne `Origin` an (ein Browser schickt ihn, ein MCP-Client nicht). Er ist ab Werk aus und endet mit der App. (Überholt für Bindung und `Host`: Der Endpunkt bindet auch `::1`, und `[::1]:<port>` gilt als `Host`; E196, [ADR 0054](0054-http-auf-loopback-als-gesicht-des-katalogs.md), mcp-server/18.)
- **Ein dauerhaftes Token je Rechner** statt eines je Start: `mm_` und 32 Zufallsbytes in base64url, in einer Datei mit Rechten 0600 unter `userData/mcp-endpoint/`, nie im Repository. Es wird mit einem Vergleich in konstanter Zeit geprüft; „Token erneuern“ macht alte Verbindungen ungültig. Wo der Endpunkt läuft, kommt es als `MINIMAP_MCP_TOKEN` in die Umgebung der Terminals und Sessions, die Minimap startet.
- **Der Endpunkt geht nicht durch den Router.** Er ist kein Client des Vertrags und kein `ConnectionIpc`-Adapter; die MCP-Server `extensions` und Inbox bieten ihre eigenen Werkzeuge an. Die Inbox behält ihre lokale Freigabe (ADR 0020).

**Warum.** Claude Code, Codex und Gemini CLI sprechen MCP nur über stdio oder HTTP, nicht über Pipe oder Socket. Ein Eintrag im Projekt (ADR 0028) muss auf jedem Rechner derselben Mannschaft gelten, ohne Pfad zu einem Programm; dafür taugt nur eine Adresse mit einem Wert aus der Umgebung. Ein Token je Start würde die Konfiguration jedes Clients bei jedem Start der App brechen, und die Einträge ließen sich nicht ins Repository legen. Das Geheimnis liegt darum auf dem Rechner, der Eintrag im Projekt nennt nur die Variable.

**Grenze.** Jedes Programm desselben Betriebssystemkontos kann die Tokendatei lesen, wie es die Pipe des Studios und die Dateien der Inbox auch lesen können (dieselbe lokale Vertrauensgrenze). Fernzugriff bleibt kein Ziel. (Überholt für das Handy im lokalen Netz: [ADR 0053](0053-fernzugriff-vom-handy-im-lokalen-netz.md).)

## Nachtrag vom 20. Dezember 2026: Die lokale Tür der Agenten-API

[ADR 0034](0034-agenten-api-nach-anwendungsfaellen.md) (agenten-zugriff Q4, D4) beantwortet architecture/116 für die CLI. Gebaut mit agenten-zugriff/16. Der lokale Client aus dem Abschnitt „Auth“ ist damit **keine** Verbindung des internen Vertrags. Er ist eine eigene Tür, die nur den Katalog der Agenten-API spricht.

- **Was sie spricht.** Eine Zeile JSON je Anfrage, `{ apiVersion, operation, input, tokens: { agent?, client? }, folder? }`. Zurück kommt eine Zeile, die Hülle `{ apiVersion, ok, result | reason }` mit Textfassung (`src/shared/agent-api/door-frames.ts`). Es gibt kein `hello`, kein `build` und keinen Kanal des Vertrags. Die Fassung ist `AGENT_API_VERSION`. Eine andere Hauptnummer ergibt `api-version-mismatch`, bevor der Rest des Rahmens zählt. Hinter der Tür liegt dasselbe Tor wie am MCP-Endpunkt (`src/main/agent-api/door.ts`, `gate.ts`): Operation, Aufrufer, Eingabe, Ziel und Zugriff.
- **Einzelheit, Abbruch und Aufrufe nebeneinander** (Fassung 1.2, Nachtrag vom 24. Dezember 2026, agenten-zugriff/30). Alle Felder sind wahlweise; die Hauptnummer bleibt.
  - Eine Ablehnung trägt wahlweise `detail` mit `path`, `rule`, `docs` und `check` (`src/shared/agent-api/refusal-detail.ts`). Ein Feld, das die lesende Seite nicht kennt, fällt weg; der Grund bleibt.
  - Eine Anfrage trägt wahlweise eine `id` (ganze Zahl ab 1). Anfragen mit `id` laufen auf einer Verbindung nebeneinander, und ihre Antwort trägt dieselbe `id`. Ohne `id` laufen sie nacheinander, wie bisher.
  - `{ cancel: <id> }` bricht den Aufruf mit dieser `id` ab und bekommt selbst keine Antwort. Schließt der Client die Verbindung, brechen alle ihre Aufrufe ab (`src/shared/agent-api/door-connection.ts`).
  - Eine ältere App antwortet ohne `id`, in der Reihenfolge der Anfragen. Ein Client schickt darum erst dann mehrere Anfragen oder ein `cancel` über eine Verbindung, wenn eine Antwort eine `id` trug. Der Client von heute öffnet je Aufruf eine Verbindung und bricht mit dem Schließen ab; das geht gegen jede App.
  - Der Client wartet 30 s über die längste Wartezeit der Operation (`longestWaitMs`) hinaus.
- **Wann sie offen ist.** Immer, solange die App läuft, auch wenn der MCP-Endpunkt aus ist. Die Tür endet mit der App. Ohne laufende App antwortet die CLI sofort `app-not-running` (Exitcode 5) und startet die App nie.
- **Liste der Operationen** (Fassung 1.2, agenten-zugriff/24). `{ apiVersion, list: { known? }, tokens }` fragt, welche Operationen der Aufrufer sieht; die Antwort nennt `{ operations: [<kennung>] }`. Mit `known` antwortet die App erst, wenn ihre Liste davon abweicht, spätestens nach fünf Minuten; so erfährt der stdio-Server von einem Schalter. Eine ältere App antwortet `invalid-input`, dann gilt der eigene Katalog der fragenden Seite.
- **Adresse.** Bei jedem Start gibt es eine neue zufällige Adresse. Sie steht in `userData/agent-api/door.json` (Ordner 0700, Datei 0600). Sessions, die Minimap startet, bekommen sie zusätzlich als `MINIMAP_AGENT_DOOR`. Die App wählt die Adresse schon beim Zusammenbau, bevor die Tür lauscht (`AgentDoorHost.address`, Nachtrag P2-8 vom 21. Dezember 2026). So bekommt auch eine Session, die früh startet, die Variable. Bis die Tür lauscht, antwortet die CLI dort `app-not-running`. Die Datei schreibt die App erst, wenn die Tür lauscht.
  - Windows: eine benannte Pipe `\\.\pipe\minimap-agent-api-<uuid>`.
  - macOS und Linux: ein Socket 0600 in einem neuen Ordner 0700 unter dem Temp-Ordner (Grenze der Pfadlänge von Sockets).

  Beim Beenden löscht die App die Datei, aber nur, wenn sie noch diese Tür nennt. Eine liegen gebliebene Datei nach einem Absturz ergibt `app-not-running`.
- **Auth, ehrlich gesagt.** Die Tür selbst gibt keinen Zugriff. Wer etwas darf, sagen allein die vorgelegten Tokens.
  - Das Token je Session (`MINIMAP_AGENT_TOKEN`) und das Client-Token (`MINIMAP_CLIENT_TOKEN`) erkennt dieselbe Funktion wie bei MCP (`callerOfTokens`, Weg `cli`). Danach prüft das Register der Zugriffe.
  - Ein Ordner in der Anfrage (`--folder`) ändert die Umgebung des Aufrufers nicht.
  - Ein eigenes Token der Tür, wie es der Abschnitt „Auth“ vorsah, entfällt. Die Tokens der Agenten-API tragen die Berechtigung schon.
  - Unix: Socket und Ordner gehören nur dem Nutzer.
  - Windows (Nachtrag 16.4 vom 21. Dezember 2026): Die Pipe hat eine DACL nur für den Nutzer. `net` von Node legt sie mit der Vorgabe von Windows an und kann keine eigene setzen. Gemessen auf Windows 11 mit Node 24.20: Lesen für Everyone und ANONYMOUS LOGON, voller Zugriff für SYSTEM, Administratoren und das eigene Konto. libuv setzt kein `PIPE_REJECT_REMOTE_CLIENTS` (`src/win/pipe.c`, `CreateNamedPipeW` mit `NULL` als Sicherheitsattribut). `uv_pipe_chmod` (`readableAll`, `writableAll`) ändert nur den Eintrag für Everyone und kann ihn nicht entfernen.
    - AF_UNIX gibt es unter Windows seit Windows 10 1803, aber nicht in libuv. `net.listen` gibt jeden Pfad als Namen an `CreateNamedPipeW`; ein Pfad unter `%LOCALAPPDATA%` ergab `EACCES`, auch mit vorhandenem Ordner. Die Zugriffsliste dieses Ordners wäre schon richtig gewesen (gemessen mit `icacls`: nur das eigene Konto, SYSTEM und Administratoren).
    - Darum setzt die App die Liste gleich nach dem Lauschen neu (`src/main/adapters/agent-api-door/pipe-access.ts`). Ein kurzer Lauf von Windows PowerShell aus dem Systemordner (`-NoProfile -NonInteractive -EncodedCommand`, .NET `PipeSecurity`, kein natives Modul) verbindet sich als Besitzer mit der Pipe. Er setzt eine geschützte Liste ohne Vererbung: volles Recht nur für das eigene Konto, Verbot für NETWORK (S-1-5-2). Das Verbot steht für `PIPE_REJECT_REMOTE_CLIENTS`. Es soll auch das eigene Konto über das Netz abweisen und damit wohl auch eine CLI in einer SSH-Sitzung, deren Token NETWORK trägt. Beides ist erwartet, nicht gemessen; gemessen ist nur, dass lokale Clients weiter verbinden.
    - Die Liste gilt für die ganze Pipe, auch für Instanzen, die libuv später anlegt. Gemessen: nach zwölf Verbindungen noch dieselbe Liste, die CLI des Nutzers erreicht die Tür weiter.
    - Der Lauf liest die Liste zurück. Die App prüft sie an SIDs (`isOwnerOnly`), weil die Namen der Konten übersetzt sind.
    - Bis die Liste steht, beantwortet die Tür keine Zeile, und die Datei der Tür entsteht erst danach.
    - Scheitert der Lauf, schließt die Tür: Sie scheitert geschlossen. Gründe können sein: kein PowerShell, Constrained Language Mode, eine Frist von 20 s, eine andere Liste. Die CLI antwortet dann `app-not-running`. Das Scheitern steht nicht nur im Protokoll: Einstellungen › MCP-Server zeigen den Zustand der Tür als Wort, „Lokale Tür: öffnet“, „offen“ oder „geschlossen“ mit einem kurzen Grund aus einer geschlossenen Menge (`listen-failed`, `access-list-failed`, `file-failed`; `src/shared/agent-api/door-state.ts`, Vertrag `agent-door.state` und `agent-door.state-changed`). Ruhig, ohne Farbe der Warnung, ohne Dialog und ohne Hinweis (Entscheidung vom 21. Dezember 2026). Der Lauf kostet beim Start der App etwa 2 bis 3 s, gemessen unter Last, und blockiert nichts sonst.
    - libuv legt die erste Instanz mit `FILE_FLAG_FIRST_PIPE_INSTANCE` an, ein anderer Prozess kann den zufälligen Namen darum nicht vorher belegen. Nach einem Absturz nennt die liegen gebliebene Datei einen Namen, den ein anderer Prozess anlegen könnte; dafür müsste er die Datei unter `%APPDATA%` lesen können, also schon im Konto des Nutzers sein.
  - Damit gilt, was der Abschnitt „Auth“ verlangt, auf allen Systemen: Socket oder Pipe nur für den Nutzer. Ein eigenes Token der Tür braucht es weiter nicht.
- **Programm.** `minimap` ist ein eigenes Node-SEA-Programm wie `inbox` (`npm run build:cli`, `bin/minimap` im Paket). Es kennt Katalog, Tür und Wörter. Befehle, Flags und Hilfe leitet es aus dem Katalog ab (`src/shared/agent-api/cli-face.ts`, `src/main/app/minimap-cli.ts`).

## Nachtrag vom 25. Dezember 2026: Die Tür ohne Fenster

[`0059-kern-ohne-fenster-mit-lokaler-tuer`](0059-kern-ohne-fenster-mit-lokaler-tuer.md) (agenten-zugriff/31) ergänzt den Nachtrag vom 20. Dezember. „Kein Daemon“ gilt weiter: Der Kern bleibt im Hauptprozess und startet nie von selbst.

- **Wann sie offen ist.** Auch, solange ein Kern ohne Fenster aus `minimap serve` läuft. „Startet die App nie“ gilt für jeden anderen Befehl, der die Tür benutzt.
- **Was sie spricht.** Neben Aufruf und `list` hat die Tür eigene Rahmen für `minimap stop`, für die Befehle unter `minimap token` und für die Rückfrage zur Stufe im Terminal von `minimap serve` (agenten-zugriff/46). Diese Rahmen gehen nicht durch das Tor.
