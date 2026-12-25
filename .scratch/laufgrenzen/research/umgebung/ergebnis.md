# Umgebung und Isolation gestarteter Sessions: Ergebnis

Recherche zu [laufgrenzen/02](../../issues/02-umgebung-und-isolation.md). Stand 19.12.2026, Code von `main` @ `b81bb1bce` (gelesen mit `git show main:<pfad>`). Alle Zeilenangaben beziehen sich auf diesen Stand. Es stehen nur Namen von Variablen hier, keine Werte.

## 1. Welche Umgebung jede gestartete Session bekommt

Legende: **voll** heißt, die Umgebung des Prozesses (oder der Login-Shell) geht ungefiltert weiter, abgesehen von Kennungen eines fremden Terminals. **Allowlist** heißt, nur benannte Variablen gehen weiter.

### Gemeinsame Zusätze, die Minimap selbst setzt

| Variable | Wer bekommt sie | Fundstelle | Markiert |
|---|---|---|---|
| `MINIMAP_MCP_TOKEN`, `MINIMAP_MCP_PORT` | jede PTY (Terminal, Session-Terminal, Start-Terminal) und jeder Agentenaufruf (`runClaude`, `printClaude`), sobald der Endpunkt an ist | `src/main/mcp-endpoint/environment.ts:18-36`, `src/main/app/compose.ts:114` | **TOKEN** |
| `MINIMAP_WORKTREE`, `MINIMAP_WORKTREE_BRANCH`, `MINIMAP_WORKTREE_BASE`, `MINIMAP_PORT_BASE` | Session im Worktree und die Befehle der Vorbereitung | `src/shared/git/worktree-agent.ts:63-70`, `src/main/git/prepare-worktree.ts:224` | |
| `MINIMAP_INBOX_TURN` | nur der verifizierte Turn über `printClaude` | `src/main/adapters/platform/claude-print-process.ts:155` | |
| `CODEX_HOME`, `ACCESS_TOKEN` | nur der native Codex-Prozess | `src/main/adapters/codex/process.ts:11-18` | **TOKEN** |
| `TERM`, `COLORTERM`, `FORCE_HYPERLINK`, ggf. `LC_CTYPE` | Terminals und `claude` | `win32-launch.ts:146-149`, `unix.ts:86-95`, `shell-launch.ts:158-169` | |

### Windows (`src/main/adapters/platform/win32.ts`)

Quelle ist `process.env` der App, also die Umgebung, mit der Minimap gestartet wurde (aus dem Explorer: Benutzer- und Systemvariablen aus der Registry; aus einem Terminal: dessen ganze Umgebung).

| Session | Umgebung | Filter | Fundstelle |
|---|---|---|---|
| Claude im Terminal (PTY, `claudeTerminal`) | voll | ohne `TERM*`, `WT_*`, `MSYSTEM`, `CONEMUANSI`, `ANSICON`, `CLAUDECODE`, `CLAUDE_CODE_ENTRYPOINT`, `TERMINAL_EMULATOR`, `VSCODE_*`, `GIT_ASKPASS` von VS Code, `NO_COLOR`, `FORCE_COLOR`; dazu MCP-Variablen | `win32.ts:313`, `win32-launch.ts:146-188` |
| `claude --bg` (neue Session ohne Terminal, **Autopilot**, Antwort im Hintergrund) | voll wie oben, dazu Worktree- und MCP-Variablen | wie oben | `win32.ts:66`, `win32.ts:283-288`, `claude-cli/index.ts:63-65,91` |
| Native Claude-Session, `claude -p`-Turns, Commit-Vorschlag, Quota | Allowlist `ENV_NAMES` + `LC_*`, danach MCP- und Inbox-Variablen | Allowlist | `win32.ts:182`, `claude-print-process.ts:8-51,152-155` |
| Native Codex-Session (`codex app-server`) | Allowlist (`PATH`, `SystemRoot`, `WINDIR`, `COMSPEC`, `PATHEXT`, `TEMP`, `TMP`, `APPDATA`, `LOCALAPPDATA`, `USERPROFILE`, `LANG`, `LC_ALL`) + `CODEX_HOME`, `ACCESS_TOKEN`; die Werkzeug-Shell schließt `ACCESS_TOKEN`, `OPENAI_API_KEY`, `CODEX_API_KEY` aus | Allowlist + `shell_environment_policy.exclude` | `codex/process.ts:11-18,36` |
| Codex im Terminal (auch **Autopilot** mit Anbieter Codex) | voll, Umgebung der Shell | ohne `ELECTRON_*` und Terminal-Kennungen | `app/host-parts.ts:197`, `shell-launch.ts:94-104,158-169`, `sessions/new-session.ts:352-353` |
| Gemini/Antigravity (`agy`) | voll | keiner | `gemini-provider/interactive.ts:22-24`, `gemini-provider/turns.ts:126` |
| Neues Terminal (Shell) | voll | ohne `ELECTRON_*` und Terminal-Kennungen | `shell-launch.ts:94-104` |
| Befehle der Vorbereitung eines Worktrees (Setup) | voll, dazu Worktree-Variablen | keiner, nicht einmal `ELECTRON_*` | `setup-shell/setup-shell.ts:57-59,74` |

### macOS und Linux (`src/main/adapters/platform/unix.ts`, `darwin.ts`, `linux.ts`)

Der wichtigste Unterschied zu Windows: Quelle für `claude` ist nicht `process.env`, sondern **alles, was die Login-Shell exportiert** (`darwin-runtime.ts`, `RESOLVE_SCRIPT` liest alle exportierten Parameter von zsh, `BASH_RESOLVE_SCRIPT` liest `env -0`). Die Shell läuft als interaktive Login-Shell (`shellArgs` = `-l -i -c`, `unix.ts:42`), liest also auch `~/.zshrc` bzw. `~/.bashrc`. macOS nimmt zsh (`darwin.ts:28`), Linux die Shell aus `SHELL` oder der Passwortdatei, für alles außer zsh bash (`linux.ts:2-16`). Was in `~/.zshrc`, `~/.zprofile` oder `~/.bashrc` exportiert wird, auch API-Schlüssel, erreicht damit jede Claude-Session, selbst wenn die App aus dem Finder oder einem Desktop-Starter kam. Ist `claude` ein Alias oder eine Funktion oder die Auflösung noch nicht fertig, geht es über die Login-Shell, die ihre Startdateien selbst liest.

| Session | Umgebung | Filter | Fundstelle |
|---|---|---|---|
| Claude im Terminal | voll (Login-Shell), dazu `COLORTERM` und Locale | keiner; anders als unter Windows fehlt `withoutForeignTerminal` | `unix.ts:178-195`, `unix.ts:86-95` |
| `claude --bg` (**Autopilot**) | voll (Login-Shell) + Worktree- und MCP-Variablen | keiner | `unix.ts:152-158` |
| Native Claude, `claude -p` | Allowlist `ENV_NAMES` + `LC_*` aus der Login-Shell-Umgebung | Allowlist | `unix.ts:160-165`, `claude-print-process.ts:153` |
| Login-Shell-Aufruf (Fallback) | `process.env` + eigene Variablen | keiner | `unix.ts:296-309` |
| Neues Terminal, Codex im Terminal | voll | ohne `ELECTRON_*` und Terminal-Kennungen | `shell-launch.ts:137-149` |
| Gemini/Antigravity | voll | keiner | wie Windows |
| Befehle der Vorbereitung | `process.env`, `PATH` aus der Login-Shell, Worktree-Variablen | keiner | `setup-shell.ts:57-74` |
| Native Codex | nicht verfügbar: `localServer` meldet außerhalb von Windows x64 `incompatible` | – | `codex/process.ts:96` (dazu `findBinary` mit `codex.exe` und `;`, `:62-80`) |

### PTY-Schicht und Katalog

Die PTY-Schicht reicht die Umgebung unverändert durch: `ptyEnvironment` entfernt nur Einträge ohne Wert (`src/main/terminal/terminal-pty.ts:4-6`, benutzt in `start-terminal.ts:65` und `terminal-runtime.ts:346,435`), die Adapter geben sie an node-pty (`adapters/node-pty/unix.ts:170`, `adapters/node-pty/win32/pty.ts:359`).

Der Katalog `src/shared/env-catalog.ts` (architecture/119) führt unter `ENV_HANDOFFS` (`:62-83`) die Variablen, die Minimap Kindprozessen setzt, mit `secret`. Als Geheimnis markiert sind `MINIMAP_INBOX_CLIENT`, `MINIMAP_INBOX_TURN` und `MINIMAP_STUDIO_TOKEN`. `MINIMAP_MCP_TOKEN` und `MINIMAP_MCP_PORT` fehlen dort, obwohl jede Session sie bekommt. `claudeEnvironment` und `shellEnvironment` entfernen keine `MINIMAP_*`-Namen. Startet man Minimap oder ein Werkzeug im Terminal einer Session, erbt es diese Werte also weiter.

### Zum Vergleich: Minimaps eigener `gh`-Aufruf

`publish-github.ts:50-77` baut eine eigene Umgebung mit genau `SystemRoot`, `WINDIR`, `HOME`, `USERPROFILE`, `APPDATA`, `LOCALAPPDATA`, `XDG_CONFIG_HOME`, `GH_CONFIG_DIR`, `LANG`, `TMPDIR`, `TEMP`, `TMP`, `DBUS_SESSION_BUS_ADDRESS`, `XDG_RUNTIME_DIR` und festen `GH_*`-Schaltern. `GH_TOKEN` und `GITHUB_TOKEN` fallen bewusst weg: `gh` meldet sich über den Schlüsselbund (Windows Credential Manager, macOS-Schlüsselbund, libsecret) oder `hosts.yml` an. Das ist der Präzedenzfall dafür, dass eine Allowlist `gh` nicht bricht, solange die Anmeldung nicht über eine Variable läuft.

## 2. Anschauung auf dem Windows-Rechner der Recherche

Umgebung **dieses Recherche-Prozesses** (ein Kindprozess von Claude Code, gestartet in einer Dev-Instanz mit `npm`-Lauf), nicht einer von Minimap gestarteten Session. Sie zeigt, was eine Session erben würde, wenn Minimap aus so einer Shell startet. 106 Namen, Werte nicht erhoben. Markiert: Name enthält `KEY`, `SECRET` oder `TOKEN`.

`AI_AGENT`, `ALLUSERSPROFILE`, `APPDATA`, `ChocolateyInstall`, `ChocolateyLastPathUpdate`, `CHROME_CRASHPAD_PIPE_NAME`, `CLAUDE_CODE_ALT_SCREEN_FULL_REPAINT`, `CLAUDE_CODE_CHILD_NOTES_DIR`, `CLAUDE_CODE_CHILD_SESSION`, `CLAUDE_CODE_ENTRYPOINT`, `CLAUDE_CODE_HOST_SHORT_TEMP_DIRS`, `CLAUDE_CODE_MESSAGING_SOCKET`, **`CLAUDE_CODE_MESSAGING_TOKEN` [TOKEN]**, `CLAUDE_CODE_SESSION_ATTENDED`, `CLAUDE_CODE_SESSION_ID`, `CLAUDE_CODE_STARTER_READS_FOLDER_SETTINGS`, `CLAUDE_JOB_DIR`, `CLAUDE_PID`, `CLAUDECODE`, `COLOR`, `COLORTERM`, `CommonProgramFiles`, `CommonProgramFiles(x86)`, `CommonProgramW6432`, `COMPUTERNAME`, `ComSpec`, `COREPACK_ENABLE_AUTO_PIN`, `DriverData`, `EDITOR`, `ELECTRON_CLI_ARGS`, `ELECTRON_EXEC_PATH`, `ELECTRON_MAJOR_VER`, `ELECTRON_RENDERER_URL`, `FORCE_HYPERLINK`, `FPS_BROWSER_APP_PROFILE_STRING`, `FPS_BROWSER_USER_PROFILE_STRING`, `GCM_INTERACTIVE`, `GIT_ASKPASS`, `GIT_EDITOR`, `GIT_TERMINAL_PROMPT`, `HOME`, `HOMEDRIVE`, `HOMEPATH`, `INIT_CWD`, `INVOCATION_ID`, `LOCALAPPDATA`, `LOGONSERVER`, `NO_COLOR`, `NODE`, `NODE_ENV`, `NODE_ENV_ELECTRON_VITE`, `NoDefaultCurrentDirectoryInExePath`, `npm_command`, `npm_config_*` (14 Namen), `npm_execpath`, `npm_lifecycle_event`, `npm_lifecycle_script`, `npm_node_execpath`, `npm_package_*` (4 Namen), `NUMBER_OF_PROCESSORS`, `OneDrive`, `OneDriveCommercial`, `OneDriveConsumer`, `OS`, `Path`, `PATHEXT`, `PROCESSOR_ARCHITECTURE`, `PROCESSOR_IDENTIFIER`, `PROCESSOR_LEVEL`, `PROCESSOR_REVISION`, `ProgramData`, `ProgramFiles`, `ProgramFiles(x86)`, `ProgramW6432`, `PROMPT`, `PSExecutionPolicyPreference`, `PSModulePath`, `PUBLIC`, `PYTHONIOENCODING`, `SESSIONNAME`, `SystemDrive`, `SystemRoot`, `TEMP`, `TERM`, `TMP`, `USERDOMAIN`, `USERDOMAIN_ROAMINGPROFILE`, `USERNAME`, `USERPROFILE`, `windir`, `WSLENV`, `ZES_ENABLE_SYSMAN`.

Die dauerhaften Variablen aus der Registry (was eine aus dem Explorer gestartete App erbt) sind deutlich weniger: Benutzer `ChocolateyLastPathUpdate`, `OneDrive*`, `Path`, `TEMP`, `TMP`; System `ChocolateyInstall`, `ComSpec`, `DriverData`, `NUMBER_OF_PROCESSORS`, `OS`, `Path`, `PATHEXT`, `PROCESSOR_*`, `PSModulePath`, `TEMP`, `TMP`, `USERNAME`, `windir`, `ZES_ENABLE_SYSMAN`. Keine davon ist markiert.

Wie die Filter mit dem markierten Namen umgehen:

| Filter | `CLAUDE_CODE_MESSAGING_TOKEN` | `CLAUDE_CODE_SESSION_ID`, `CLAUDE_CODE_MESSAGING_SOCKET` |
|---|---|---|
| `claudeEnvironment` (Terminal, `claude --bg`, Autopilot) | geht weiter | gehen weiter |
| `shellEnvironment` (Shell, Codex-Terminal) | geht weiter | gehen weiter |
| `printEnvironment` (nativ Claude) | fällt weg | fallen weg |
| `planEnvironment` (nativ Codex) | fällt weg | fallen weg |

Nebenbefund: `claudeEnvironment` entfernt nur `CLAUDECODE` und `CLAUDE_CODE_ENTRYPOINT` (`win32-launch.ts:184-185`). Startet man Minimap aus einer Claude-Code-Session, erben Terminal- und Autopilot-Sessions deren Kennung, Socket und Token der Nachrichtenverbindung. Ob Claude Code diese Variablen im Kind auswertet, ist nicht geprüft.

## 3. Filter nach FreeHand-Vorbild

FreeHand schließt nach [Recherche B9](../../../agent-harness/research/freehand/uebernahme.md) Variablen mit `*KEY*`, `*SECRET*` und `*TOKEN*` aus. Codex kennt dafür `shell_environment_policy`, und Minimap nutzt es schon für die Werkzeug-Shell des nativen Codex (`codex/process.ts:36`).

Es gibt zwei Ebenen, die getrennt bewertet werden müssen:

- **Ebene Prozess:** Was der Agentenprozess selbst bekommt. Hier liegt die Anmeldung beim Anbieter.
- **Ebene Werkzeug-Shell:** Was die Befehle des Agenten (Bash-Werkzeug) bekommen. Das kann nur der Anbieter filtern (Codex: `shell_environment_policy`). Eine gleichwertige Einstellung für Claude Code ist in dieser Recherche nicht geprüft.

### Was ein Namensfilter `*KEY*|*SECRET*|*TOKEN*` bricht

| Ablauf | Bricht? | Betroffen | Beleg |
|---|---|---|---|
| Minimaps eigener MCP-Endpunkt | **ja**, wenn er vor den Zusätzen filtert | alle Sessions, `${MINIMAP_MCP_TOKEN}` im Projekteintrag | `mcp-endpoint/environment.ts`; Lösung schon vorhanden: Zusätze nach dem Filter (`claude-print-process.ts:152-153`) |
| Native Codex-Anmeldung | **ja** auf Ebene Prozess | `ACCESS_TOKEN` ist `env_key` des Anbieters | `codex/process.ts:16,24`; Codex filtert darum nur die Werkzeug-Shell |
| Anmeldung beim Anbieter über Variablen | **ja** | `ANTHROPIC_API_KEY`, `CLAUDE_CODE_OAUTH_TOKEN`, `AWS_SECRET_ACCESS_KEY`/`AWS_SESSION_TOKEN` (Bedrock), `OPENAI_API_KEY`, `GEMINI_API_KEY`/`GOOGLE_API_KEY`; Terminal- und Autopilot-Sessions | native Claude-Session verlangt ohnehin die claude.ai-Anmeldung (`claude-native/access.ts:13-19`), ist also nicht betroffen |
| Anmeldung über Schlüsselbund/Datei | nein | Claude-Abo, `gh` über Keyring, Git Credential Manager | Probe Windows unten |
| `gh` | **ja** nur bei `GH_TOKEN`/`GITHUB_TOKEN`/`GH_ENTERPRISE_TOKEN` | Nutzer, die `gh` über Variablen anmelden (CI-Gewohnheit) | Minimap selbst ruft `gh` schon ohne diese Variablen (`publish-github.ts:50-77`) |
| Setup-Skripte | **ja** bei privaten Registries | `NPM_TOKEN`, `NODE_AUTH_TOKEN` (`.npmrc` mit `${NPM_TOKEN}`), `PIP_INDEX_URL` mit Token bleibt durch, `HF_TOKEN`, `CARGO_REGISTRY_TOKEN` | Befehle der Vorbereitung laufen heute ganz ungefiltert (`setup-shell.ts:74`) |
| Fehlalarme | harmlos, aber vorhanden | `TOKENIZERS_PARALLELISM`, `SSH_KEY_PATH`, `KEYCHAIN_*`, `GPG_KEY` | |
| Lücken | – | `*PASSWORD*`, `*PASSWD*`, `*CREDENTIAL*`, `PGPASSWORD`, `DATABASE_URL` mit Passwort, `*_PAT`, `*AUTH*` werden nicht erkannt | |

### Was eine Allowlist wie `ENV_NAMES` zusätzlich bricht

Sie lässt `SSH_AUTH_SOCK` weg (Git über SSH mit Agent unter macOS und Linux), `SHELL` (welche Shell das Bash-Werkzeug nimmt), `TERM`, `EDITOR`, `GIT_*`-Einstellungen, Werkzeugketten (`JAVA_HOME`, `NVM_DIR`, `PNPM_HOME`, `GOPATH`, `CARGO_HOME`, `VIRTUAL_ENV`, `PYENV_ROOT`, `ANDROID_HOME`) und alle Projektvariablen. Für Setup-Skripte und Tests, die der Agent im Worktree ausführt, ist das der größere Bruch als der Namensfilter.

### Probe Windows (19.12.2026, nur Exitcodes)

Ein Node-Skript startete fünf Befehle im Worktree einmal mit voller Umgebung und einmal mit der Allowlist `ENV_NAMES` + `LC_*` aus `claude-print-process.ts`. Ausgaben wurden nicht festgehalten.

| Befehl | voll | Allowlist |
|---|---|---|
| `claude auth status --json` | 0 | 0 |
| `gh auth status` | 0 | 0 |
| `git ls-remote --exit-code origin HEAD` (HTTPS) | 0 | 0 |
| `npm --version` | 0 | 0 |
| `node --version` | 0 | 0 |

Verbleibende Namen mit Allowlist: `APPDATA`, `COMSPEC`, `HOME`, `HOMEDRIVE`, `HOMEPATH`, `LOCALAPPDATA`, `PATH`, `PATHEXT`, `PROGRAMFILES`, `ProgramData`, `ProgramFiles(x86)`, `ProgramW6432`, `SYSTEMROOT`, `TEMP`, `TMP`, `TMPDIR`, `USERNAME`, `USERPROFILE`, `WINDIR`.

Grenzen: Auf diesem Rechner melden sich `claude` und `gh` über Datei bzw. Schlüsselbund an, nicht über Variablen. Die Probe zeigt also nur, dass dieser Weg hält. Für `gh` ist das mit Exitcode 0 belegt. Für `claude` heißt Exitcode 0 nur, dass der Befehl lief; das Feld `loggedIn`, das Minimap selbst liest (`claude-native/access.ts`), wurde nicht ausgewertet. Die Allowlist der Probe war `ENV_NAMES` + `LC_*` ohne die Zusätze aus Abschnitt 6 (`SSH_AUTH_SOCK`, `SHELL`, `TERM`). Ein echtes Setup-Skript (`npm ci` mit privater Registry) lief nicht; `npm --version` ist nur ein Stellvertreter. macOS und Linux fehlen.

### Bewertung

Ein Filter lohnt sich, aber nicht als FreeHand-Namensfilter für alle Sessions:

1. **Nur für unbeaufsichtigte Läufe** (Autopilot, Always-on). Ein Terminal, das der Nutzer selbst öffnet, ist seine Shell und bleibt ungefiltert.
2. **Denylist statt Allowlist** auf Ebene Prozess: `KEY|SECRET|TOKEN|PASSWORD|PASSWD|CREDENTIAL` im Namen, mit Ausnahmen für die Anmeldevariablen des gewählten Anbieters (sonst bricht die Anmeldung über Variablen) und einer Durchlassliste in `SETTINGS` (nicht über Umgebungsvariablen, Q32 in `docs/twelve-factor.md`).
3. **Minimaps eigene Variablen nach dem Filter** (`MINIMAP_MCP_*`, `MINIMAP_WORKTREE*`), wie `claude-print-process.ts:152-153` es heute schon tut.
4. Die Befehle der Vorbereitung laufen nur nach Zustimmung (`new-session.ts:92`) und brauchen oft Registry-Token. Sie bleiben ungefiltert, sollten aber wenigstens `ELECTRON_*` verlieren wie die Shell.

## 4. Geheimnisschutz im Laufprotokoll des Autopiloten

**Befund: Die Eigenschaft gilt heute nicht.** Die Ausgabe eines gescheiterten Schritts wird nur gekürzt, nicht geprüft.

Schreibweg des Autopiloten:

- `src/shared/autopilot/unattended-start.ts:256-262`: `keptOutput` behält die letzten 64 000 Zeichen, sonst nichts.
- `src/main/autopilot/start-ticket.ts:311` (Ausgabe der Vorbereitung), `:131` (`preparationFailure`), `:478` (Meldung von `claude --bg`), `src/main/autopilot/watcher.ts:342` (Fehlermeldung eines Starts).
- `src/main/autopilot/watcher.ts:348` → `startedRun` (`src/shared/autopilot/runs.ts:140-151`, `failureFacts` übernimmt `output`) → `runs-store.ts:25-29` → `userData/autopilot-runs.json`.
- Zweite Senke: das Gedächtnis des Wächters in `userData/autopilot.json` (`src/shared/autopilot/watch.ts:87-93`, `storedFailureFacts`). Von dort zeigt die Oberfläche die Ausgabe (`src/renderer/src/autopilot/autopilot-view.ts:234`, `AutopilotStuckRow.vue:29,53`). `runsView` hält sie aus der Liste der Läufe heraus (`runs.ts:104-106`).
- Unter `src/main/autopilot` und `src/shared/autopilot` ruft nichts `hasCredentials` oder einen Geheimnisschutz.

Schutz bei Workflows:

- `src/main/workflows/runs/storage.ts:18-31` (`sensitive`): Feldnamen nach `privateField`, freie Texte über `hasCredentials` (`src/shared/util/credentials.ts:1-6`: `Bearer`/`Basic`, private Schlüssel, Zugangsdaten in URLs, `sk-…`, `gh[pousr]_…`) und über den Geheimnisschutz der Workflows (`src/main/workflows/policy/secret-guard.ts:37-64`, erkennt die bekannten, verschlüsselt gespeicherten Werte per Rolling-Hash und HMAC).
- Wirkung: `storage.ts:54,70` **verweigert** das Schreiben bzw. Lesen mit `reason: 'sensitive'`; es wird nicht maskiert. Verdrahtet in `src/main/workflows/monitor/index.ts:75-76`.

Folge für den Autopiloten: Die Workflow-Geheimnisse gehören zu einem Workflow-Monitor je Umgebung. Für den Autopiloten bleibt realistisch `hasCredentials` plus ein Maskieren statt Verweigern, denn ein verworfener Lauf verlöre die Diagnose. Das ist eine Entscheidung für ein Folgeticket.

## 5. Abgeschottete Ausführung

Was es schon gibt: Der Worktree trennt die Dateien. Die native Claude-Session setzt `blockReadsOutsideWorkingDirectories` und `blockWritesOutsideWorkingDirectories`, `--restricted` und ohne Hooks (`claude-native/request.ts:64-101`). Der native Codex läuft mit `windows.sandbox: unelevated` (`codex/process.ts:33`). Terminal- und Autopilot-Sessions (`claude --bg`) laufen mit den vollen Rechten des Nutzers.

Aufwand ist geschätzt, nicht gemessen.

| Option | Windows | macOS | Linux | Was bricht |
|---|---|---|---|---|
| Container (Docker, Podman, Devcontainer) | hoch: Docker Desktop mit WSL2, Pfade übersetzen, ConPTY-Anbindung an `docker exec` | hoch: Docker Desktop, OrbStack oder colima; Bind-Mount langsam; Schlüsselbund im Container nicht erreichbar | mittel: Podman rootless, Bind-Mount nativ | Anmeldung (Abo-Anmeldung liegt im Schlüsselbund bzw. `~/.claude`, im Container braucht es `claude setup-token`, also ein Token als Variable); Minimap liest Sessions aus `~/.claude` des Hosts, `claude attach` und `--bg` laufen im Container; Werkzeugketten müssen im Image liegen |
| WSL | hoch, nur Windows | – | – | kaum Schutz: WSL sieht standardmäßig `/mnt/c` und startet Windows-Programme (Interop); eigenes `~/.claude`; Worktree auf `/mnt/c` langsam |
| Eigenes Benutzerkonto | hoch: Start unter anderem Konto braucht Passwort oder Dienst, ConPTY über Kontogrenzen schwierig, ACLs auf Worktree | mittel bis hoch: `sudo -u`/launchd, ACLs, eigene Anmeldung bei Claude und `gh` | mittel: `sudo -u`/`systemd-run --uid`, Gruppenrechte auf Worktree | jede Anmeldung doppelt; Session-Dateien unter fremdem Home; Minimap muss fremde Prozesse stoppen dürfen |
| Sandbox des Anbieters (Claude Code `--settings`, Codex `sandbox`) | Codex: vorhanden; Claude: nicht geprüft | nicht geprüft | nicht geprüft | Einstellung je Start über `--settings` ist mit ADR 0028 vereinbar, weil keine Projektdatei geändert wird |

**Empfehlung: Eine eigene abgeschottete Ausführung ist jetzt nicht nötig.** Gründe: Jede der drei Optionen bricht die Abo-Anmeldung oder das Lesen der Sessions aus `~/.claude`. Das ist Minimaps Kern (Sessions zeigen, nie zwei Schreiber). Der Aufwand ist auf Windows, der Hauptplattform, überall hoch. Der günstige Hebel ist der Umgebungsfilter für unbeaufsichtigte Läufe (Abschnitt 3) und der Geheimnisschutz im Laufprotokoll (Abschnitt 4). Wer mehr Schutz will, startet Minimap selbst in einer VM oder einem eigenen Konto; das braucht keine Funktion in der App.

**Neu prüfen, wenn** der Autopilot Repositories bearbeiten soll, denen der Nutzer nicht vertraut (fremde Pull Requests, Issues als Eingabe), oder wenn Claude Code eine Sandbox für die Werkzeug-Shell auch unter Windows anbietet, die sich je Start einschalten lässt.

## 6. Probelauf je Plattform (offen, braucht einen Menschen auf macOS und Linux)

Ziel nach dem Kriterium: Ein Lauf mit einer **Allowlist** deckt Anmeldung beim Anbieter, `gh` und Setup-Skripte ab, auf Windows, macOS und Linux. Die Denylist aus Abschnitt 3 läuft als Zusatz mit. Festgehalten werden nur Exitcodes, Namen und bei `claude` die Felder `loggedIn` und `authMethod`, nie E-Mail, Organisation oder Werte.

Vorbereitung je Plattform: ein Repo mit Remote auf GitHub (einmal HTTPS, einmal SSH), Claude-Abo angemeldet, `gh` angemeldet, ein Wegwerf-Worktree mit den eingestellten Befehlen der Vorbereitung (mindestens `npm ci`).

1. Das Skript unten außerhalb des Repos als `probe.cjs` speichern.
2. Unter macOS und Linux aus einer interaktiven Login-Shell starten (`zsh -l -i` bzw. `bash -l -i`), denn so liest Minimap dort die Umgebung (`unix.ts:42`). Unter Windows aus einer normalen PowerShell.
3. `node probe.cjs <worktree> "<setup-befehl>"` ausführen, etwa `node probe.cjs ~/tmp/probe-wt "npm ci"`.
4. Zweite Runde mit gesetzten Testwerten in derselben Shell: `ANTHROPIC_API_KEY=probe GH_TOKEN=probe NPM_TOKEN=probe node probe.cjs …`. Erwartung: Allowlist und Denylist entfernen alle drei; `claude` meldet dann weiter die Abo-Anmeldung (`authMethod` `claude.ai`).
5. Die Ausgabe als Tabelle Befehl × Umgebung × Plattform hier im Ordner ablegen.

**Bestanden**, wenn mit der Allowlist auf allen drei Plattformen `claude` `loggedIn: true` meldet, `gh auth status` und `git ls-remote` über HTTPS mit 0 enden und der Setup-Befehl denselben Exitcode wie mit voller Umgebung hat. Was mit der Allowlist bricht (erwartet: Git über SSH ohne `SSH_AUTH_SOCK`, wenn die Zusätze fehlen; Setup mit privater Registry), wird mit Namen der fehlenden Variable festgehalten. Die Denylist sollte überall denselben Exitcode wie die volle Umgebung haben.

```js
// probe.cjs: Befehle mit voller, Allowlist- und Denylist-Umgebung starten. Nur Exitcodes und Namen.
const { spawnSync } = require('node:child_process')
const [cwd, setup] = process.argv.slice(2)
const ALLOW = new Set(['PATH','HOME','USER','LOGNAME','USERPROFILE','HOMEDRIVE','HOMEPATH','USERNAME','SYSTEMROOT','WINDIR','COMSPEC','PATHEXT','TEMP','TMP','TMPDIR','APPDATA','LOCALAPPDATA','PROGRAMDATA','PROGRAMFILES','PROGRAMFILES(X86)','PROGRAMW6432','XDG_CONFIG_HOME','XDG_DATA_HOME','XDG_CACHE_HOME','XDG_RUNTIME_DIR','DBUS_SESSION_BUS_ADDRESS','CLAUDE_CONFIG_DIR','CLAUDE_CODE_GIT_BASH_PATH','SSL_CERT_FILE','SSL_CERT_DIR','NODE_EXTRA_CA_CERTS','HTTPS_PROXY','HTTP_PROXY','NO_PROXY','ALL_PROXY','LANG',
  // Zusätze gegenüber ENV_NAMES (claude-print-process.ts:8-45):
  'SSH_AUTH_SOCK','SHELL','TERM'])
const DENY = /KEY|SECRET|TOKEN|PASSWORD|PASSWD|CREDENTIAL/i
const pick = (keep) => Object.fromEntries(Object.entries(process.env).filter(([n]) => keep(n)))
const envs = {
  voll: { ...process.env },
  allowlist: pick((n) => ALLOW.has(n.toUpperCase()) || /^LC_[A-Z_]+$/i.test(n)),
  denylist: pick((n) => !DENY.test(n))
}
const cmds = [
  ['claude', 'claude auth status --json'],
  ['gh', 'gh auth status'],
  ['git-https', 'git ls-remote --exit-code origin HEAD'],
  ['git-ssh', 'git ls-remote --exit-code git@github.com:' + (process.env.PROBE_REPO || 'OWNER/REPO') + '.git HEAD'],
  ...(setup ? [['setup', setup]] : [])
]
for (const [label, env] of Object.entries(envs)) {
  for (const [name, cmd] of cmds) {
    const r = spawnSync(cmd, { cwd, env, shell: true, encoding: 'utf8', timeout: 600000 })
    let extra = ''
    if (name === 'claude') {
      try { const j = JSON.parse(r.stdout); extra = ' loggedIn=' + j.loggedIn + ' authMethod=' + j.authMethod } catch { extra = ' (kein JSON)' }
    }
    console.log(label, name, 'exit=' + r.status + extra)
  }
  console.log(label, 'Namen:', Object.keys(env).sort().join(','))
}
```

`PROBE_REPO` nennt das Repo für die SSH-Probe (`besitzer/name`). Die Zeile `Namen:` der vollen Umgebung ist zugleich die Liste je Plattform für Abschnitt 1; Namen mit `KEY`, `SECRET` oder `TOKEN` vor dem Ablegen markieren.

Windows ist mit der Allowlist ohne Zusätze und fünf Befehlen vorgeprüft (Abschnitt 3). Auch dort fehlen SSH, ein echtes Setup, `loggedIn` und die Denylist.

Das in der Ticketzeile genannte „Experiment EXP-08 der Recherche“ gibt es in `.scratch/agent-harness/research/` nicht; `EXP-08` steht nur in `.scratch/app-rahmen/research/seitenleiste-links/` und meint dort Tastenkürzel.
