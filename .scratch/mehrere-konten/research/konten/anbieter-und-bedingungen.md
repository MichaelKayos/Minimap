# Recherche: Mehrere Konten (Claude Code, Codex, Ollama) und Nutzungsbedingungen

Stand: 2026-12-20. Nur Web, nur Primärquellen; wo nur Sekundärquellen (GitHub-Issues Dritter, Community) existieren, ist das markiert. Zitate sind kurze Ausschnitte (< 15 Wörter). **[D]** = dokumentiert, **[I]** = eigene Schlussfolgerung, **[U]** = nicht verifiziert / nur Sekundärquelle.

Hinweis zu OpenAI: `developers.openai.com/codex/*` leitet per 308 auf `learn.chatgpt.com/docs/*` um; diese Seiten werden hier als offizielle OpenAI-Doku behandelt.

---

## A. Claude Code

### A1. Wo liegen Login und Daten, was ändert `CLAUDE_CONFIG_DIR`?

**Credentials [D]** (https://code.claude.com/docs/en/authentication#credential-management)
- macOS: verschlüsselter macOS-Schlüsselbund; wenn der Schreibzugriff scheitert (z. B. gesperrter Schlüsselbund über SSH), Rückfall auf `~/.claude/.credentials.json` (Modus `0600`).
- Linux: `~/.claude/.credentials.json`, Modus `0600`.
- Windows: `%USERPROFILE%\.claude\.credentials.json`, geschützt durch die ACLs des Benutzerprofils.
- Mit `CLAUDE_CONFIG_DIR`: `.credentials.json` liegt im angegebenen Verzeichnis, und der Schlüsselbund-Eintrag ist an das Verzeichnis gebunden – „a session with a different `CLAUDE_CONFIG_DIR` reads a different entry“.
- **Ausnahme**: Console-Anmeldungen *ohne* API-Schlüssel (Anthropic-„Profile“) liegen außerhalb des Konfigverzeichnisses (`~/.config/anthropic` bzw. `%APPDATA%\Anthropic`, steuerbar mit `ANTHROPIC_CONFIG_DIR`); getrennte Konfigverzeichnisse halten zwei solche Anmeldungen nicht auseinander (https://code.claude.com/docs/en/authentication#log-in-with-multiple-accounts, https://code.claude.com/docs/en/env-vars).

**Name des Schlüsselbund-Dienstes [U]**: Die Doku nennt keinen Dienstnamen. Drittprojekte berichten übereinstimmend `Claude Code-credentials` (Standard) bzw. ein Suffix aus den ersten 8 Hex-Zeichen von SHA-256 des Konfigpfads, sobald `CLAUDE_CONFIG_DIR` gesetzt ist (auch wenn er auf `~/.claude` zeigt) – z. B. https://github.com/kevin-lee/token-watchroo/issues/91, https://github.com/kuen54/CCCostMonitor/pull/55. Interna, keine stabile Schnittstelle.

**Was `CLAUDE_CONFIG_DIR` verschiebt [D]**
- env-vars: „All settings, session history, and plugins are stored under this path“; ausdrücklich „Useful for running multiple accounts side by side“ (https://code.claude.com/docs/en/env-vars).
- `.claude`-Verzeichnis-Doku: persönliche Settings, Session-Verlauf, Plugins **und die `.claude.json`** wandern mit (https://code.claude.com/docs/en/claude-directory#directory-locations). `~/.claude.json` enthält „account details, per-project trust decisions, your personal MCP servers“.
- Unter dem Konfigverzeichnis liegen u. a.: `projects/<project>/<session>.jsonl` (Transkripte, inkl. Subagent-Transkripte), `projects/<project>/memory/` (Auto-Memory), `history.jsonl` (Prompt-Verlauf), `file-history/`, `tasks/` (Task-Listen), `stats-cache.json` (`/usage`-Summen), `sessions/` (eine Datei je laufender Session zur Erkennung paralleler Sessions), `jobs/` und `daemon/` (Hintergrund-Sessions) (https://code.claude.com/docs/en/claude-directory#application-data).
- `todos/`, `statsig/`, `logs/` sind Altlasten, werden nicht mehr geschrieben.
- **Ausnahme**: `child-logs/` (Remote-Control-Logs) bleibt in `~/.claude`, auch mit `CLAUDE_CONFIG_DIR` (ebd.).
- Der Temp-/Scratchpad-Ordner hängt an `CLAUDE_CODE_TMPDIR`, nicht am Konfigverzeichnis (ebd.).
- In Projekt- und lokalen Settings wird `CLAUDE_CONFIG_DIR` ignoriert; er wirkt aus Shell, Benutzer- oder Managed-Settings (https://code.claude.com/docs/en/env-vars).

### A2. Mehrere angemeldete Konten parallel?
- **Ja, dokumentiert [D]**: Abschnitt „Log in with multiple accounts“: Jedes Konto bekommt ein eigenes Konfigverzeichnis mit eigenen Settings, eigenem Session-Verlauf und eigenem claude.ai-Login oder API-Schlüssel; Beispiel `alias claude-work='CLAUDE_CONFIG_DIR=~/.claude-work claude'` (https://code.claude.com/docs/en/authentication#log-in-with-multiple-accounts).
- **Einschränkungen [D]**:
  - Console-Anmeldungen ohne Schlüssel werden nicht getrennt (siehe oben).
  - Env-Credentials haben Vorrang vor dem gespeicherten Login. `ANTHROPIC_AUTH_TOKEN`, `ANTHROPIC_API_KEY`, `apiKeyHelper` und `CLAUDE_CODE_OAUTH_TOKEN` stehen in der Rangfolge vor dem `/login`-OAuth. Steht eins davon in der geerbten Umgebung, überschreibt es das Konto des Verzeichnisses (https://code.claude.com/docs/en/authentication#authentication-precedence).
  - Managed `forceLoginOrgUUID` kann Konten anderer Organisationen blockieren.
- **[I]**: Transkripte/Projekte sind je Verzeichnis getrennt. Eine App, die Sessions über mehrere Konten hinweg zeigen will, muss alle Konfigverzeichnisse lesen. `claude --resume` findet nur Sessions des eigenen Verzeichnisses.

### A3. Weitere Anmeldewege [D]
Quellen: https://code.claude.com/docs/en/authentication, https://code.claude.com/docs/en/env-vars, https://code.claude.com/docs/en/cli-reference#cli-commands

**Rangfolge der Anmeldewege**
1. Cloud-Provider (`CLAUDE_CODE_USE_BEDROCK`/`_VERTEX`/`_FOUNDRY`)
2. `ANTHROPIC_AUTH_TOKEN`
3. `ANTHROPIC_API_KEY` (interaktiv einmal bestätigen; in `-p` immer genutzt)
4. `apiKeyHelper`
5. `CLAUDE_CODE_OAUTH_TOKEN`
6. Anthropic-Profile/Federation
7. Abo-OAuth aus `/login`

**Einzelne Wege**
- **`claude setup-token`**: erzeugt ein OAuth-Token mit einem Jahr Laufzeit (Abo nötig). Es wird nicht gespeichert, nur ausgegeben; Nutzung über `CLAUDE_CODE_OAUTH_TOKEN`. Kann keine Remote-Control-Sessions aufbauen und keine claude.ai-Connectors laden. `--bare` liest es nicht.
- **`CLAUDE_CODE_OAUTH_TOKEN` in Unterprozessen**: wird nicht an `claude -p` vererbt, das in Hooks oder Bash-Befehlen läuft (env-vars, Abschnitt Subprocess-Scrub).
- **`CLAUDE_CODE_OAUTH_REFRESH_TOKEN` + `CLAUDE_CODE_OAUTH_SCOPES`**: `claude auth login` tauscht das Refresh-Token ohne Browser ein; nur einmal verwendbar.
- **`/login`, `/logout`**: `/logout` setzt auch den Erststart-Zustand zurück. Shell: `claude auth login` / `claude auth logout`.
- **`claude auth status`**: gibt JSON aus, mit `--text` lesbaren Text. Exit-Code 0 = angemeldet, 1 = nicht angemeldet. Dokumentierte Felder: `configDirectory` (ab v2.1.268), `authMethod` (`none|claude.ai|oauth_token|api_key|api_key_helper|third_party`), `loginExpiresAt` (ab v2.1.318). Mit `--text` gibt es zusätzlich eine Zeile `Sign-in ends: …`. Ein vollständiges JSON-Beispiel ist nicht dokumentiert. Organisations- oder E-Mail-Felder im JSON sind nicht dokumentiert **[U]**; `/status` zeigt aber `Organization`- und `Email`-Zeilen.
- **`forceLoginMethod`** (`claudeai` | `console` | `gateway`) und **`forceLoginOrgUUID`** (eine oder mehrere Org-IDs): gedacht für Managed Settings. Sessions mit Env-Credentials werden dann beim Start abgewiesen. `claude setup-token` beachtet nur `forceLoginMethod` (https://code.claude.com/docs/en/authentication#restrict-login-to-your-organization).

### A4. Nutzung / Rate-Limits je Konto
- **Statusline-JSON [D]** (https://code.claude.com/docs/en/statusline#rate-limit-usage)
  - Felder: `rate_limits.five_hour.used_percentage` und `.resets_at`, `rate_limits.seven_day.used_percentage` und `.resets_at` (0–100 bzw. Unix-Sekunden). Hinter einem Apps-Gateway: `rate_limits.spend_limit.*`.
  - Nur für Pro/Max/Ultra und erst nach der ersten API-Antwort. Jedes Fenster kann fehlen und verschwindet nach `resets_at`.
- **stream-json / Agent SDK [D]**
  - Nachricht `type: "rate_limit_event"` mit `rate_limit_info { status: "allowed"|"allowed_warning"|"rejected", resetsAt?, utilization?, errorCode?: "credits_required", canUserPurchaseCredits?, hasChargeableSavedPaymentMethod?, overageEnabled? }` (https://code.claude.com/docs/en/agent-sdk/typescript#sdkratelimitevent).
  - Python `RateLimitEvent` wird ausgelöst, wenn sich der Status ändert (https://code.claude.com/docs/en/agent-sdk/python#ratelimitevent).
  - Ein Feld, das zwischen 5-Stunden- und Wochenfenster unterscheidet, ist in diesem Auszug nicht dokumentiert **[U]**.
- **`/usage` [D]**: Alias `/cost`. Die historischen Summen stammen aus `stats-cache.json` (https://code.claude.com/docs/en/commands, https://code.claude.com/docs/en/claude-directory).
- **`/status` [D]**: zeigt Login-Methode, Ablauf („Expired — log in again“), Org/E-Mail und welche Credential inaktiv ist (authentication-Seite).
- **`/usage-credits`**: führt zu claude.ai > Settings > Usage (https://code.claude.com/docs/en/costs#add-usage-credits-to-your-subscription).
- **Öffentliche API**: Eine öffentliche API zum Abfragen des Abo-Kontingents habe ich nicht gefunden **[U]**. Drittwerkzeuge lesen OAuth-Tokens aus Schlüsselbund oder Datei und rufen interne Endpunkte auf. Das ist nicht dokumentiert und berührt die Regel „may not collect, store, or intermediate Claude.ai credentials“ (siehe D).
- **Retry bei Limits**: `CLAUDE_CODE_RETRY_WATCHDOG` und `CLAUDE_CODE_RETRY_WATCHDOG_USAGE_LIMIT_RECHECK_MS` warten Session- und Wochenlimits ab (env-vars).

### A5. `claude agents`, `claude attach`, Hintergrund/Remote, Agent SDK
- **Agent View / Supervisor [D]** (https://code.claude.com/docs/en/agent-view)
  - Mit `CLAUDE_CONFIG_DIR` nutzt der Supervisor dieses Verzeichnis und läuft als eigene Instanz mit eigenen Sessions, also ein Daemon je Konfigverzeichnis.
  - Zustand liegt in `daemon/roster.json`, `jobs/<id>/state.json` und `daemon.log`. Die Dateien sind „not a stable interface“; für Skripte ist `claude agents --json` gedacht.
  - Der Supervisor nutzt dieselben gespeicherten Credentials wie interaktive Sessions. Bei Env-Auth (`CLAUDE_CODE_OAUTH_TOKEN`) muss `claude agents` aus einer Shell mit gesetzter Variable starten, danach `claude respawn <id>`.
  - Befehle: `claude --bg`, `claude attach <id>`, `claude logs`, `claude stop`, `claude daemon status|stop`.
- **Cloud-Sessions [D]**: nutzen immer die Abo-Credentials; `ANTHROPIC_API_KEY` überschreibt sie nicht (authentication-Seite).
- **Remote Control [D]**: endet, wenn der Login abläuft. Ein `setup-token`-Token kann keine Remote-Control-Sessions aufbauen.
- **Agent SDK [D]**
  - Das `env`-Feld setzt die Umgebung des Claude-Code-Prozesses. In TypeScript **ersetzt** es die Umgebung, daher `...process.env` mitgeben (https://code.claude.com/docs/en/agent-sdk/configuration#set-environment-variables).
  - Die Hosting-Doku empfiehlt `CLAUDE_CONFIG_DIR` je Mandant, damit sich Mandanten keine `~/.claude.json` teilen (https://code.claude.com/docs/en/agent-sdk/hosting#multi-tenant-isolation).
  - Mit einem frischen `CLAUDE_CONFIG_DIR` scheitert die Anmeldung („Not logged in“), sofern kein Token oder Schlüssel gesetzt ist (https://code.claude.com/docs/en/agent-sdk/session-storage).
- **SDK-Auth-Regel [D], exakter Wortlaut (Overview, Note):**
  > „Unless previously approved, Anthropic does not allow third party developers to offer claude.ai login or rate limits for their products, including agents built on the Claude Agent SDK. Use the API key authentication methods described in the Quickstart instead.“

  (https://code.claude.com/docs/en/agent-sdk/overview)

  Der Wortlaut übersteigt die 15-Wort-Grenze für Zitate, weil die genaue Fassung angefragt war. Weitere Regeln dazu stehen auf der Legal-Seite (siehe D).

---

## B. Codex CLI

### Ablage [D]
- **`CODEX_HOME`**: „root for Codex state, including config, auth, logs, sessions, skills“. Standard ist `~/.codex`; das Verzeichnis muss existieren (https://learn.chatgpt.com/docs/config-file/environment-variables).
- **`CODEX_SQLITE_HOME`**: Ablage für den SQLite-Zustand, Standard = `CODEX_HOME` (ebd.).
- **Auth**:
  - Ablage: `~/.codex/auth.json` (Klartext) oder der OS-Credential-Store (https://learn.chatgpt.com/docs/auth).
  - `cli_auth_credentials_store = file | keyring | auto | ephemeral`. `keyring` scheitert ohne Store, `auto` fällt auf die Datei zurück, `ephemeral` hält die Daten nur im Prozess (https://learn.chatgpt.com/docs/config-file/config-reference).
  - Ob der Keyring-Eintrag je `CODEX_HOME` getrennt ist, ist nicht dokumentiert **[U]**.
- **Sessions**:
  - Offiziell: „sessions“ unter `CODEX_HOME`; der NFS-Leitfaden nennt `$CODEX_HOME/sessions/` (https://learn.chatgpt.com/docs/environments/network-file-systems).
  - Das genaue Layout `sessions/YYYY/MM/DD/rollout-…jsonl` (ältere Dateien teils `.jsonl.zst`) ist nur aus Issues/Tests belegt **[U]** (https://github.com/openai/codex/blob/main/codex-rs/app-server/tests/common/rollout.rs).
  - `codex exec --ephemeral` schreibt keine Rollouts (https://learn.chatgpt.com/docs/developer-commands?surface=cli).
- **`history.jsonl`**: nur wenn `history.persistence = save-all`. Logs liegen unter `$CODEX_HOME/log` (config-reference).

### Profile [D]
- **Zweck**: `--profile <name>` legt `$CODEX_HOME/<name>.config.toml` über `config.toml`. Seit 0.134.0 werden `[profiles.x]`-Tabellen nicht mehr gelesen (https://learn.chatgpt.com/docs/config-file/config-advanced).
- **Inhalt**: Die Beispiele zeigen nur Modell, Reasoning und Approval.
- **Konten [I/U]**: Dass Profile das Konto wechseln, steht nirgends. Auth folgt `CODEX_HOME` („Authentication still uses `CODEX_HOME`“, developer-commands). Getrennte Konten bekommt man also über getrennte `CODEX_HOME`-Verzeichnisse, nicht über Profile.

### Login-Status [D]
- `codex login`: Anmeldung per ChatGPT-OAuth, Device-Auth, API-Schlüssel oder Token über stdin.
- `codex login status`: gibt den Auth-Modus aus, Exit-Code 0 bei Anmeldung.
- `codex logout`: entfernt beide Credential-Arten.
- Quelle für alle drei: https://learn.chatgpt.com/docs/developer-commands?surface=cli
- Admins können `forced_login_method` (`chatgpt|api`) und `forced_chatgpt_workspace_id` setzen (https://learn.chatgpt.com/docs/auth).
- Env-Variablen: `CODEX_API_KEY` (nicht interaktiv) und `CODEX_ACCESS_TOKEN` (ChatGPT-/Codex-Token für vertrauenswürdige Automatisierung) (environment-variables).

### Nutzung / Rate-Limits
- **CLI**: `/status` in einer Codex-CLI-Session zeigt die Nutzung **[D]** (https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan).
- **Limits je Plan**: Plus/Business Standard haben ein 5-Stunden- und ein Wochenlimit, Pro/Business Premium nur ein Wochenlimit (ebd.).
- **App-Server [D]** (https://learn.chatgpt.com/docs/app-server)
  - `account/read`: liefert `{ account: { type: "chatgpt", email, planType } | { type: "apiKey" } | null, requiresOpenaiAuth }`.
  - `account/login/start`: `type: "apiKey"` oder `"chatgpt"`, Antwort mit `loginId` und `authUrl`.
  - `account/logout`: Danach folgt `account/updated`.
  - `account/rateLimits/read`: liefert `rateLimits { limitId, primary { usedPercent, windowDurationMins, resetsAt }, secondary }` sowie `rateLimitsByLimitId`.
  - `account/rateLimits/updated`: Notification bei jeder Änderung.
- **Fenster zuordnen [U]**: Fenster nach `windowDurationMins` unterscheiden (300 / 10080), nicht nach primary/secondary (Community-Hinweis).
- **Mehrere Konten im App-Server [D, experimentell]**: Laut README bleibt mit `accountSession/add` der aktuelle Nutzer aktiv, während ein zweiter im Browser autorisiert wird. `accountSession/list` liefert Sessions; Wechsel nur auf den aktiven Login, gesteuert über das Feature `chatgpt_account_switching` (https://github.com/openai/codex/blob/main/codex-rs/app-server/README.md). Details, auch ob es im CLI angeboten wird, sind nicht verifiziert.
- **`rate_limits` in `exec --json` / Rollout-`token_count`-Events [U]**: Issues melden `null` in älteren Versionen (https://github.com/openai/codex/issues/14880, https://github.com/openai/codex/issues/14728). Der aktuelle Stand ist nicht offiziell belegt.

---

## C. Ollama
- **`OLLAMA_HOST` [D]**
  - Server bindet standardmäßig an `127.0.0.1:11434`. Über `OLLAMA_HOST` umstellbar, z. B. `0.0.0.0:11434` (https://docs.ollama.com/faq).
  - Der Client (CLI) nutzt dieselbe Variable für entfernte Server, Beispiel `OLLAMA_HOST=my-server:11434 ollama run …` (https://docs.ollama.com/capabilities/speech; Quelltext `envconfig/config.go`: https://github.com/ollama/ollama/blob/main/envconfig/config.go).
  - Browser-Herkünfte: `OLLAMA_ORIGINS`.
- **API-Basis [D]**: lokal `http://localhost:11434/api`, Cloud direkt `https://ollama.com/api` mit `Authorization: Bearer $OLLAMA_API_KEY`. „Cloud requests need an API key. Local requests do not.“ (https://docs.ollama.com/api/introduction, https://docs.ollama.com/cloud/api.md)
- **Mehrere Endpunkte**: Ein offizielles Mehr-Host-Konzept gibt es nicht. Jeder Endpunkt ist eine eigene Basis-URL **[I]**.
- **Cloud-Modelle / Konto [D]**
  - Cloud-Modelle über den lokalen Server brauchen `ollama signin` (oder die Anmeldung in der App). Die Bindung läuft über den lokalen Schlüssel `~/.ollama/id_ed25519.pub`.
  - Abschalten mit `OLLAMA_NO_CLOUD=1` oder `disable_ollama_cloud` (https://docs.ollama.com/faq).
- **Limits [D]**
  - Pläne: Pay-as-you-go, Pro mit 60 $ Guthaben pro Monat, Max mit 300 $, Team mit 1.000 $ (geteilt), Enterprise.
  - Parallelität: 3 Anfragen (PAYG/Pro) bzw. 10 (Max/Team).
  - Rücksetzung monatlich. Die alten Session- und Wochenlimits gelten für die neuen Pläne nicht mehr (https://ollama.com/pricing).
  - Endpunkte `/api/usage` (Zeiträume 24 h/7 d/30 d) und `/api/balance` brauchen einen API-Schlüssel (https://docs.ollama.com/cloud/usage.md).
- **Konten [D]**: „Ollama is one account per person“. Ein Team-Konto ist separat und mit demselben Login umschaltbar (https://ollama.com/pricing).

---

## D. Nutzungsbedingungen

### Anthropic
- **Consumer Terms** (Stand Oct 8, 2025; https://www.anthropic.com/legal/consumer-terms)
  - Teilen verboten: „may not share your Account login information“ und kein „make your Account available to anyone else“.
  - Automatisierung: „Except when you are accessing our Services via an Anthropic API Key or where we otherwise explicitly permit it“ ist der Ausnahmeteil. Verboten ist der Zugriff „through automated or non-human means“.
  - Umgehung: verboten ist „bypassing any of our systems or protective measures“.
  - Eine Begrenzung der Kontenzahl je Person gibt es in den Terms **nicht**.
- **Usage Policy** (Effective Dec 8, 2026; https://www.anthropic.com/legal/aup)
  - Mehrere Konten: „Coordinate malicious activity across multiple accounts, or create multiple accounts, to avoid detection,“ (laut erstem Abruf weiter mit „circumvent product guardrails“).
  - Bann-Umgehung: „Circumvent a ban through the use of a different account“.
  - Beschränkungen: „Intentionally bypass or interfere with capabilities, restrictions, or guardrails“.
  - Weiterverkauf: „Resell, proxy, or otherwise provide access to Claude through unauthorized means“, einschließlich „services that route requests through consumer subscriptions“.
- **Claude Code Legal & Compliance** (https://code.claude.com/docs/en/legal-and-compliance)
  - Limits: „Advertised usage limits … assume ordinary, individual usage of Claude Code and the Agent SDK.“
  - OAuth: dient ausschließlich den Abo-Käufern, gedacht für „ordinary use of Claude Code and other native Anthropic applications“.
  - Fremdanbieter: Anthropic erlaubt nicht, „to offer Claude.ai login into their own applications“. Verboten ist auch, Anfragen über Free/Pro/Max/Ultra-Credentials für die eigenen Nutzer zu leiten.
  - Credentials: Entwickler dürfen keine Claude.ai-Credentials „collect, store, or intermediate“. Die Anmeldung muss über Anthropics eigenen Ablauf laufen.
  - Ausnahme: Es hindert nicht, dass sich ein Nutzer im **„unmodified Claude Code binary with their own Claude subscription“** anmeldet. Die Binary darf nicht verändert und keine Anmeldemethode entfernt werden.
  - Durchsetzung: Anthropic kann „without prior notice“ durchsetzen.
- **Support [D]**: Limits gelten gemeinsam für Claude und Claude Code. Pro/Max haben ein Fünf-Stunden- und ein Wochenlimit (https://support.claude.com/en/articles/11145838-use-claude-code-with-your-pro-max-or-ultra-plan). Zu mehreren Konten einer Person sagt der Support nichts.

### OpenAI
- **Terms of Use** (Updated January 16, 2026; https://openai.com/policies/terms-of-use/)
  - Teilen verboten: „may not share your account credentials or make your account available“.
  - Extraktion verboten: „Automatically or programmatically extracting data or Output“.
  - Limits: verboten ist „circumventing any rate limits or restrictions“.
  - Mehrere Konten: keine Klausel.
- **Service Terms** (Updated December 14, 2026; https://openai.com/policies/service-terms/): Abschnitt Codex behandelt nur Lizenzen der Ausgabe. Nichts zu Konten, Limits oder Automatisierung.
- **Usage Policies** (Effective December 17, 2026; https://openai.com/policies/usage-policies/): verbietet „circumventing our safeguards“. Nichts zu mehreren Konten.
- **Hilfe-Artikel**: Zu mehreren Konten steht in https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan nichts.

### Ollama
- „one account per person“ (https://ollama.com/pricing). Die Nutzungsbedingungen von Ollama selbst habe ich nicht geprüft **[U]**.

### Bewertung (erlaubt / unklar / verboten)

| Fall | Anthropic | OpenAI | Ollama |
|---|---|---|---|
| (a) eine Person, mehrere Abos | **Erlaubt (implizit)**: Die Doku beschreibt selbst „work and personal accounts“ über `CLAUDE_CONFIG_DIR`; die Terms setzen keine Grenze. **Verboten**, wenn die Konten angelegt werden, um Erkennung, Schutzmaßnahmen oder einen Bann zu umgehen (AUP). Mehrere *private* Max-Abos nur für mehr Kontingent: **unklar** („ordinary, individual usage“) | **Unklar**: Keine Klausel. Der App-Server unterstützt selbst (experimentell) einen zweiten Login | **Verboten** für mehrere persönliche Konten („one account per person“); Team-Konto zusätzlich erlaubt |
| (b) manuell zwischen Konten wechseln | **Erlaubt**: dokumentiert (`/login`, getrennte Konfigverzeichnisse) | **Erlaubt**: `codex login`/`logout`, getrennte `CODEX_HOME`, `accountSession`-Wechsel (experimentell) | Persönlich ↔ Team: erlaubt |
| (c) Desktop-App steuert die offizielle CLI mit eigenem Login | **Erlaubt, mit Auflagen [I]**: unveränderte Binary, Anmeldung im CLI-Ablauf von Anthropic, die App liest, speichert oder vermittelt keine Tokens. **Nicht erlaubt**: eigener claude.ai-Login in der App oder ein Agent-SDK-Produkt mit Abo-Login ohne Freigabe. **Grauzone**: Tokens aus Schlüsselbund oder `.credentials.json` lesen, um Limits abzufragen (Regel „collect, store, or intermediate“) | **Erlaubt, mit Auflagen [I]**: Der App-Server ist eine offizielle Client-Schnittstelle. Die Klausel gegen programmatische Extraktion ist für die offizielle CLI nicht als Sperre formuliert; nicht geklärt | Lokal und mit eigenem API-Schlüssel: erlaubt |
| (d) Konten automatisch rotieren, um Limits zu umgehen | **Verboten**: AUP (Beschränkungen umgehen, mehrere Konten zur Umgehung), Consumer Terms (keine Schutzmaßnahmen umgehen), Legal („ordinary, individual usage“) | **Verboten**: „circumventing any rate limits or restrictions“ | **Verboten** („one account per person“) |

**Folgerung für Minimap [I]**
- Mehrere Konten sauber trennen: je Konto ein `CLAUDE_CONFIG_DIR` bzw. `CODEX_HOME`, den Login immer der CLI überlassen, keine Credential-Dateien lesen.
- Status und Kontingent nur aus offiziellen Kanälen nehmen: `claude auth status`, Statusline-`rate_limits`, `rate_limit_event`, Codex `account/rateLimits/read`.
- Den Kontowechsel nur auf ausdrücklichen Klick des Nutzers anbieten, nie automatisch beim Erreichen eines Limits.
