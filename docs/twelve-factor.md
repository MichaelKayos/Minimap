# 12-Factor für Minimap

Welche Faktoren der [Twelve-Factor App](https://12factor.net/) für eine Desktop-App gelten und wo Minimap sie erfüllt. Entschieden im Grilling vom 16. Dezember 2026 (Q29, Q32–Q35); Plan: [12-Factor](../.scratch/architecture/specs/twelve-factor.md).

| Faktor | Stand | Beleg oder Ticket |
|---|---|---|
| I Codebasis | erfüllt | ein Repository für alle Systeme |
| II Abhängigkeiten | erfüllt | `package-lock.json`, `npm ls --depth=0` in `npm run check` |
| III Konfiguration | erfüllt | Katalog der Umgebungsvariablen `src/shared/env-catalog.ts`, [Liste unten](#umgebungsvariablen), architecture/119 |
| IV Unterstützende Dienste | erfüllt | Claude CLI, git, ripgrep hinter Ports (`src/main/ports/`, ADR 0015) |
| V Build, Release, Run | erfüllt | electron-builder, versionierte Pakete, Selbst-Aktualisieren |
| VI Prozesse ohne Zustand | erfüllt | kein Zustand auf Modulebene (Lint `moduleState`), Zustand in den App-Daten |
| VII Port-Bindung | gilt nicht | kein Server, kein TCP im ausgelieferten Build ([ADR 0024](adr/0024-ein-vertrag-ueber-jede-verbindung-kein-daemon.md)) |
| VIII Nebenläufigkeit | erfüllt | Prozessmodell in ADR 0024 und ADR 0008 |
| IX Wegwerfbarkeit | umsetzen | Ablauf beim Beenden mit Frist vorhanden; Budget für Start und Beenden, architecture/121 |
| X Dev/Prod-Parität | umsetzen | Ersatzteile bestehen die Suite ihres Adapters, architecture/122 |
| XI Logs als Strom | erfüllt | JSON-Zeilen in Datei und stdout, Stufen, Kennung je Vorgang (`src/main/diagnostics/logger.ts`, [Abschnitt unten](#protokoll)), architecture/120 |
| XII Admin-Prozesse | später | über [the-minimap-cli](../.scratch/the-minimap-cli/spec.md) |

**Regeln aus dem Grilling.**

- **Konfiguration (Q32):** Umgebungsvariablen nur für Entwicklung, Tests und Diagnose, nie als zweiter Weg für Einstellungen; die bleiben in `SETTINGS`. Ein Katalog `MINIMAP_*` liest einmal am Start mit Valibot; ungültig fällt auf die Vorgabe mit einer Zeile im Protokoll, unbekannt gibt eine Warnung. Geheimnisse kommen nie ins Protokoll.
- **Logs (Q33):** jede Zeile als JSON in die Datei und auf stdout, in jedem Build; Stufen `error`, `warn`, `info`, `debug` nur mit `MINIMAP_LOG_LEVEL=debug`; eine Kennung je Vorgang vom Router; `info` für Start, Beenden, Fenster und Terminals, ohne Inhalte von Nutzern.
- **Wegwerfbarkeit (Q34):** erst messen (E2E, Fake-Stufe), dann Budget = Median + 50 % als Leistungsvertrag, der nur sinken darf.
- **Parität (Q35):** ein Lint-Test erzwingt, dass jedes Ersatzteil unter `tests/fakes/` die Konformitätssuite seines Adapters besteht; fehlende Suiten in einer Liste, die nur schrumpft.

## Protokoll

Das Protokoll des Hauptprozesses (`folderLog` in `src/main/diagnostics/logger.ts`, Port `Logger` in `src/main/ports/logger.ts`, architecture/120) schreibt jede Zeile als JSON auf stdout und in `main.log` im Ordner `logs` der App. Ab 1 MiB beginnt eine neue Datei, die vorige bleibt als `main.previous.log`. Fehlversuche beim Koppeln eines Handys, deren Menge offen ist (Vorgang `remote-control.pairing.unlimited`: ohne Code, bei schon 16 Geräten oder ohne offene Einladung), stehen im selben Ordner in `pairing.log` und `pairing.previous.log` mit derselben Grenze: Eine Flut aus dem Netz verdrängt so nicht die übrigen Zeilen (agenten-zugriff/58). Jede Zeile trägt `at`, `level` und `operation`, dazu die Felder des Vorgangs. Das Protokoll legt `processLog` an. Es beginnt mit `app.start`, danach folgen die Befunde des Katalogs. Läuft gerade eine Anfrage oder Nachricht der Oberfläche, trägt sie auch `requestId`.

- **Stufen:** `error` (etwas misslang), `warn` (etwas stimmt nicht, die App läuft weiter, etwa `env.unknown`), `info` (Stand) und `debug`. `MINIMAP_LOG_LEVEL` legt fest, bis zu welcher Stufe geschrieben wird. Vorgabe ist `info`, `debug` erscheint also nur mit `MINIMAP_LOG_LEVEL=debug`. Die Stufe gilt für Datei und stdout.
- **Zeilen `info`:** `app.start` (Version, gepackt, System), `app.quit` (Zahl der Schritte beim Beenden), `window.open` und `window.close` (Nummer der Seite, Art des Fensters), `terminal.start` und `terminal.end` (Kennung, Art, wie es endete, Exit-Code). Inhalte von Nutzern stehen nie darin: kein Ordner, kein Befehl, keine Eingabe, keine Ausgabe eines Terminals, nichts aus Transkripten (Test `tests/unit/main/terminal/terminal-log.test.ts`).
- **Kennung je Vorgang:** Der Router (`src/main/ipc/router.ts`) gibt jeder Anfrage und jeder Nachricht eine Kennung aus acht Zeichen und führt Prüfung und Handler mit ihr aus. Das Protokoll liest sie über `AsyncLocalStorage` (`src/main/diagnostics/request-context.ts`). So trägt jede Zeile, die währenddessen entsteht, die Kennung, auch nach `await`.
- **stdout ohne Konsole:** Die Zeile geht über `console.log`. Node verwirft Fehler des Stroms dabei, und ohne Konsole, etwa in der gepackten App unter Windows, gibt Node einen Strom, der verwirft. Wirft trotzdem etwas, bleibt die Zeile in der Datei. Für Fehler, die später kommen (EPIPE einer Pipe unter Windows), hängt `logUncaught` einen Zuhörer an `process.stdout`; der Abbau nimmt ihn wieder ab.
- **E2E:** Der Treiber liest die Konsole des Hauptprozesses und nimmt die Stufe aus dem JSON (`levelOf` in `tests/e2e/support/harness.mjs`). Er zeigt `warn` und `error` und erkennt Abweichungen vom Vertrag weiter.

## Umgebungsvariablen

Der Katalog `src/shared/env-catalog.ts` (architecture/119) führt jede Variable `MINIMAP_*`. Variablen gibt es nur für Entwicklung, Tests und Diagnose; Einstellungen von Nutzern stehen in `SETTINGS` (Q32). Gelesen wird einmal am Start am Rand: `src/main/index.ts` und `src/main/app/host-parts.ts` lesen mit `readEnv(process.env)`, `compose` schreibt die Befunde ins Protokoll. Ein ungültiger Wert gilt als die Vorgabe und gibt die Zeile `env.invalid` mit Name, Wert und Vorgabe. Ist die Variable ein Geheimnis, fehlt der Wert. Eine unbekannte Variable `MINIMAP_*` gibt die Warnzeile `env.unknown` (Stufe `warn`), nur mit dem Namen. Ein leerer Wert gilt wie keiner.

ESLint hält die Grenze (`processEnv` und `minimapEnv` in `eslint.config.js`, Test `tests/lint/umgebungsvariablen.test.ts`). `process.env` steht im Hauptprozess nur in den Adaptern, die `PATH`, Ordner des Systems oder die Umgebung von Kindprozessen brauchen, und bei den Lesern des Katalogs. `MINIMAP_*` liest auch ein Adapter nicht selbst aus `process.env`. Die einzige Ausnahme ist das Einzelprogramm `inbox`: Es nimmt seine Übergaben ab und löscht sie, bevor es `git` startet.

**Von der App gelesen.**

| Variable | Art | Vorgabe | Gültig | Zweck |
|---|---|---|---|---|
| `MINIMAP_LANGUAGE` | Test | keine | `de`, `en` | Legt die Sprache für Tests und Screenshots fest und geht vor der Wahl im Menü. Die E2E-Suite setzt und löscht sie im laufenden Hauptprozess (`tests/e2e/support/driver.mjs`). Darum liest die Sprache sie bei jeder Frage neu (`envValue`). |
| `MINIMAP_QUALIFICATION` | Test | keine | Text | Name des Prüfprofils für die Paketprobe `--qualify-session-storage`. Das Muster prüft `qualifyStorage`. |
| `MINIMAP_LOG_LEVEL` | Diagnose | `info` | `error`, `warn`, `info`, `debug` | Wie viel das Protokoll schreibt (Q33, [Protokoll](#protokoll)). `debug` nur zur Diagnose. |
| `MINIMAP_E2E_HIDE_CONPTY` | Test | `0` | `0`, `1` | Der PTY-Helfer unter Windows tut so, als fehle ConPTY. Das wirkt nur im E2E-Build (reliability/15). Der Helfer liest den Katalog in seinem eigenen Prozess. |
| `MINIMAP_E2E_BACKGROUND` | Test | `0` | `0`, `1` | Fenster öffnen im Hintergrund, ohne unter macOS den Fokus des Nutzers zu nehmen. `tests/e2e/run.mjs` setzt sie unter macOS. Das wirkt nur im E2E-Build. |

**Übergaben an Kindprozesse.** Diese Variablen setzt Minimap selbst. Sie sind keine Konfiguration und haben darum keine Art. Der Katalog kennt sie, damit sie keine Warnung geben, etwa wenn die App im Terminal eines Worktrees startet.

| Variable | Geheim | Empfänger |
|---|---|---|
| `MINIMAP_INBOX_CLIENT`, `MINIMAP_INBOX_TURN` | ja | Einzelprogramm `inbox` (MCP-Server des Postfachs) |
| `MINIMAP_STUDIO_PIPE` | nein | MCP-Prozess `studio` (`report_result`) |
| `MINIMAP_STUDIO_TOKEN` | ja | MCP-Prozess `studio`. Er löscht das Token nach dem Lesen. |
| `MINIMAP_WORKTREE`, `MINIMAP_WORKTREE_BRANCH`, `MINIMAP_WORKTREE_BASE`, `MINIMAP_PORT_BASE` | nein | Agenten und Skripte in einem Worktree |
| `MINIMAP_INPUTS` | nein | Workflow-Skript (Eingaben als JSON) |
| `MINIMAP_MCP_TOKEN` | ja | Jede PTY und jeder Agent, den Minimap startet: Token des MCP-Endpunkts |
| `MINIMAP_MCP_PORT` | nein | Dieselben: Port des MCP-Endpunkts |
| `MINIMAP_AGENT_DOOR` | nein | CLI `minimap` (Adresse der lokalen Tür der Agenten-API) |
| `MINIMAP_AGENT_TOKEN` | ja | Sessions, die Minimap startet: Token je Session der Agenten-API für CLI und MCP |
| `MINIMAP_CLIENT_TOKEN` | ja | CLI `minimap` und MCP in einem fremden Client: Client-Token, das der Nutzer dort einträgt |
| `MINIMAP_SECRET_*` | ja | Workflow-Skript (je Geheimnis eine Variable) |

**Nur für Skripte und Testtreiber.** Diese Variablen liest nicht die App, sondern `scripts/`, `tests/` oder `vitest.config.ts`. Sie stehen im Katalog nur als bekannte Namen.

| Variable | Art | Leser |
|---|---|---|
| `MINIMAP_E2E_*` (etwa `ROOT`, `STAGE`, `GREP`, `ARTIFACTS`, `OUT`, `DISPLAY`, `SCALE`) | Test | E2E-Treiber `tests/e2e/` |
| `MINIMAP_LATENZ_*` | Diagnose | Messungen `scripts/measure/`, E2E-Stufe `latenz` |
| `MINIMAP_TEST_WORKERS`, `MINIMAP_SERIAL_IO` | Test | `vitest.config.ts` |
| `MINIMAP_SMOKE_XVFB` | Test | `scripts/package/smoke-linux-package.mjs` |
| `MINIMAP_SCREENSHOT_OUTPUT_DIR`, `MINIMAP_WORKSPACE_LAYOUT_SHOTS` | Entwicklung | Screenshots der E2E-Suite |
| `MINIMAP_FAKE_CLAUDE_ECHO` | Test | `tests/fake-claude/` |
| `MINIMAP_MANIFEST`, `MINIMAP_MEASURE_MIGRATION` | Diagnose | Unit-Tests (Vertrag, Migration) |
| `MINIMAP_LOCAL_CLAUDE`, `MINIMAP_LOCAL_CODEX`, `MINIMAP_REAL_CLAUDE_TURN` | Test | Unit-Tests gegen echte CLIs, nur auf Wunsch |

Keine Umgebungsvariablen sind `MINIMAP_CHECK_OUTGOING`, `MINIMAP_E2E_SEAMS` und `__MINIMAP_E2E__`. Sie sind Schalter, die der E2E-Build beim Bauen einsetzt (`define` in `tests/e2e/build/electron.vite.config.ts`, gelesen über `import.meta.env`). `MINIMAP_PROBE`, `MINIMAP_PIDS`, `MINIMAP_HANGUP` und `MINIMAP_TEST` setzen Unit-Tests nur ihren eigenen Testprogrammen.

Eine neue Variable bekommt einen Eintrag im Katalog und eine Zeile hier. Die App liest sie aus `readEnv` am Rand und reicht sie als Teil weiter.
