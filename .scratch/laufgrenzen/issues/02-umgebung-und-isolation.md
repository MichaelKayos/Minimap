# 02: Umgebung und Isolation gestarteter Sessions

**What to build:** Welche Umgebungsvariablen erben die Sessions, die Minimap startet, und braucht ein unbeaufsichtigter Lauf eine abgeschottete Ausführung über den Worktree hinaus?

**Type:** research

**Status:** needs-triage

[Spec](../spec.md) · [security](../../security/spec.md) · [terminal](../../terminal/spec.md) · [worktree-management](../../worktree-management/spec.md)

## Abnahmekriterien

- [x] Die Umgebung einer von Minimap gestarteten Session ist je Plattform aufgelistet. Variablen mit `KEY`, `SECRET` oder `TOKEN` im Namen sind markiert, ohne ihre Werte festzuhalten.
  - Prüfung: review · Liste enthält nur Namen · manual
  - Beleg: manuell · [Ergebnis](../research/umgebung/ergebnis.md) Abschnitte 1 und 2: je Session und Plattform aus dem Code von `main` @ b81bb1bce, dazu 106 Namen eines Prozesses auf Windows, nur Namen, markiert `CLAUDE_CODE_MESSAGING_TOKEN`, `MINIMAP_MCP_TOKEN`, `ACCESS_TOKEN`
- [x] Ein Vorschlag für einen Filter, nach dem Vorbild von `shell_environment_policy` in FreeHand, ist bewertet. Die Bewertung zeigt, welche bestehenden Abläufe er bricht, etwa die Anmeldung beim Anbieter oder `gh`.
  - Prüfung: review · Gegenprobe an Autopilot und nativer Session · manual
  - Beleg: manuell · [Ergebnis](../research/umgebung/ergebnis.md) Abschnitt 3, gegengeprüft an `claude --bg` des Autopiloten (`win32.ts:66`, `unix.ts:152-158`), nativer Claude-Session (`claude-print-process.ts:8-51`) und nativem Codex (`codex/process.ts:11-36`)
- [ ] Ein Probelauf mit einer Allowlist von Umgebungsvariablen deckt Anmeldung beim Anbieter, `gh` und Setup-Skripte ab, auf jeder Plattform (Experiment EXP-08 der Recherche). Native Claude- und Codex-Sessions filtern schon heute; Terminal- und Autopilot-Sessions erben alles.
  - Prüfung: critical · Probelauf je Plattform, Liste nur mit Namen · manual
- [ ] Fehlerausgaben im Laufprotokoll des Autopiloten (`autopilot-runs.json`, bis 64 000 Zeichen) laufen durch denselben Geheimnisschutz wie bei Workflows.
  - Prüfung: review · Fundstelle im Code und Gegenprobe · manual
- [x] Optionen für eine abgeschottete Ausführung sind mit Aufwand je Plattform verglichen: Container, WSL oder ein eigenes Benutzerkonto. Die Empfehlung kann auch „nicht nötig“ sein.
  - Prüfung: standard · Empfehlung mit Grund · manual
  - Beleg: manuell · [Ergebnis](../research/umgebung/ergebnis.md) Abschnitt 5, Empfehlung „nicht nötig“ mit Grund und Auslöser, Aufwand geschätzt

## Comments

- 2026-12-19 (Recherche): Zwei Kriterien bleiben offen, darum bleibt der Status.
  - **Probelauf je Plattform (critical):** Nur Windows ist vorgeprüft (Allowlist `ENV_NAMES`, `claude auth status`, `gh auth status`, `git ls-remote` über HTTPS, `npm --version`: alle Exitcode 0 wie mit voller Umgebung). Bei `claude` ist nur der Exitcode belegt, nicht `loggedIn`. Es fehlen macOS und Linux, die SSH-Anmeldung bei Git, ein echtes `npm ci` und die vorgeschlagene Denylist. Das braucht einen Menschen an je einem Mac und Linux-Rechner. Die genaue Probe mit Skript steht im [Ergebnis](../research/umgebung/ergebnis.md#6-probelauf-je-plattform-offen-braucht-einen-menschen-auf-macos-und-linux), Abschnitt 6.
  - **Geheimnisschutz im Laufprotokoll:** Die Eigenschaft gilt heute nicht. `keptOutput` (`src/shared/autopilot/unattended-start.ts:256-262`) kürzt nur auf 64 000 Zeichen. Die Ausgabe geht über `start-ticket.ts:131,311,478` und `watcher.ts:342,348` ungeprüft nach `autopilot-runs.json` und `autopilot.json`. Workflows prüfen mit `sensitive` (`src/main/workflows/runs/storage.ts:18-31,54,70`, `hasCredentials` und `secret-guard.ts`) und verweigern dann das Schreiben. Vorschlag: ein Folgeticket in `always-on-agents` oder `security`, das vor dem Schreiben `hasCredentials` anwendet und maskiert statt verwirft, damit die Diagnose bleibt. Ob maskieren oder verwerfen, entscheidet der Product Owner.
  - Die Ticketzeile nennt „Experiment EXP-08 der Recherche“. In `.scratch/agent-harness/research/` gibt es kein EXP-08; die Probe in Abschnitt 6 ersetzt es.
  - Die Behauptung der Ticketzeile „Terminal- und Autopilot-Sessions erben alles“ stimmt bis auf Kennungen fremder Terminals (`claudeEnvironment`). Unter macOS und Linux erben sie sogar alles, was die Login-Shell exportiert. Codex im Terminal und Gemini erben ebenfalls alles. Der native Codex filtert, läuft auf `main` aber nur unter Windows x64 (`codex/process.ts:96`).
- 2026-12-19, Entscheidungen des Nutzers:
  - **Isolation** (Container, WSL, eigenes Konto): nicht nötig. Kriterium 5 ist abgehakt; die Empfehlung aus der Antwort gilt.
  - **Geheimnisschutz im Laufprotokoll (Kriterium 4):** Die Eigenschaft gilt heute nicht, das Kriterium bleibt offen. Der Nutzer hat **Maskieren** gewählt, nicht Verweigern. Folge: Bugticket [always-on-agents/18](../../always-on-agents/issues/18-geheimnisse-in-der-fehlerausgabe-des-autopiloten.md). Das Kriterium wird mit dessen Behebung abgehakt.
  - **Zwei Lecks in der Umgebung gestarteter Sessions:** Folgeticket [security/11](../../security/issues/11-umgebung-gestarteter-sessions-zwei-lecks.md) (`MINIMAP_MCP_TOKEN` als Geheimnis im Katalog, `claudeEnvironment` lässt Kennungen fremder Claude-Sessions durch).
  - **Probelauf je Plattform (Kriterium 3, critical):** bleibt offen und der Status bleibt `needs-triage`. Es braucht einen Menschen an einem Mac und einen an einem Linux-Rechner (Probe mit Skript: [Ergebnis, Abschnitt 6](../research/umgebung/ergebnis.md#6-probelauf-je-plattform-offen-braucht-einen-menschen-auf-macos-und-linux)). Windows ist vorgeprüft.

## Answer

**Kurz:** Native Sessions filtern (Allowlist), alles andere erbt die ganze Umgebung. Ein Filter lohnt sich nur für unbeaufsichtigte Läufe und als Denylist mit Ausnahmen. Eine eigene abgeschottete Ausführung ist nicht nötig. Das Laufprotokoll des Autopiloten hat heute keinen Geheimnisschutz. Einzelheiten mit Fundstellen im [Ergebnis](../research/umgebung/ergebnis.md). Stand 19.12.2026, `main` @ b81bb1bce.

| Session | Windows | macOS, Linux |
|---|---|---|
| Claude im Terminal, `claude --bg` (auch Autopilot) | `process.env` ohne Kennungen fremder Terminals | alle Exporte der interaktiven Login-Shell (`-l -i`, also auch `~/.zshrc`), ohne Filter |
| Native Claude, `claude -p` | Allowlist `ENV_NAMES` + `LC_*` | dieselbe Allowlist |
| Native Codex | Allowlist, Werkzeug-Shell ohne `ACCESS_TOKEN`, `OPENAI_API_KEY`, `CODEX_API_KEY` | nicht verfügbar (nur Windows x64) |
| Codex im Terminal (auch Autopilot), Gemini, Shell | voll | voll |
| Befehle der Vorbereitung | voll, auch `ELECTRON_*` | voll, `PATH` der Login-Shell |

Minimap setzt selbst Variablen mit `TOKEN` im Namen: `MINIMAP_MCP_TOKEN` für jede Session, `ACCESS_TOKEN` für den nativen Codex. `MINIMAP_MCP_TOKEN` fehlt im Katalog `ENV_HANDOFFS` (`src/shared/env-catalog.ts:62-83`), der andere Übergaben als Geheimnis führt.

**Filter.** Ein Namensfilter `*KEY*|*SECRET*|*TOKEN*` auf Ebene Prozess bricht die Anmeldung über Variablen (`ANTHROPIC_API_KEY`, `CLAUDE_CODE_OAUTH_TOKEN`, Bedrock, `OPENAI_API_KEY`), `gh` mit `GH_TOKEN` und Setup-Skripte mit `NPM_TOKEN`. Er bricht Minimaps MCP-Endpunkt, wenn die eigenen Variablen nicht erst danach dazukommen. Er übersieht `PASSWORD` und `CREDENTIAL`. Anmeldung über Schlüsselbund oder Datei (Claude-Abo, `gh`, Git Credential Manager) hält. Unter Windows belegt die Probe das mit der Allowlist für `gh` und `git` über HTTPS. `claude` endete mit 0, `loggedIn` wurde nicht gelesen. Eine Allowlist bricht zusätzlich SSH-Agent, Werkzeugketten und Projektvariablen. Vorschlag: eine Denylist nur für Autopilot und Always-on, mit Ausnahmen für die Anmeldung des gewählten Anbieters. Eigene Durchlassnamen kommen in `SETTINGS`, Minimaps Variablen nach dem Filter.

**Geheimnisschutz.** Nicht erfüllt, siehe Comments. Workflows verweigern sensible Läufe (`storage.ts:54,70`), der Autopilot kürzt nur (`unattended-start.ts:256-262`).

**Isolation: nicht nötig.** Container, WSL und eigenes Konto brechen jedes die Abo-Anmeldung oder das Lesen der Sessions aus `~/.claude`. Unter Windows ist der Aufwand überall hoch, und WSL schützt kaum. Der günstige Hebel sind Filter und Geheimnisschutz. Neu prüfen, wenn der Autopilot fremde, nicht vertraute Eingaben bearbeiten soll oder Claude Code eine je Start einschaltbare Sandbox unter Windows anbietet.

**Grenzen der Prüfung.** Die Umgebung ist aus dem Code von `main` abgeleitet. Gemessen ist nur der Prozess dieser Recherche unter Windows, keine von Minimap gestartete Session. FreeHands Filter ist nur aus [B9 der Recherche](../../agent-harness/research/freehand/uebernahme.md) bekannt, nicht aus deren Quellen. Ob Claude Code eine Einstellung wie `shell_environment_policy` für seine Werkzeug-Shell hat, ist nicht geprüft, ebenso seine Sandbox. Die Aufwände der Isolation sind geschätzt.
