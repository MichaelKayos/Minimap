# Inventar: Berechtigungsprofile je Anbieter und Weg (Stand 2026-12-21)

> **Stand vor der Migration.** Dieses Inventar hält fest, wie die Berechtigungsprofile vor `cli-aufrufe/28` auf Flags, Einstellungen und RPC-Werte abgebildet waren, mit den alten Namen `edit` und `bypass` (Branch `feature/agenten-zugriff`, 21. Dezember 2026). Seitdem gilt ein Profilmodell (`read-only`, `approval`, `workspace`, `full`) und seine Abbildung steht im Aufrufkatalog (`src/shared/cli-calls/profiles.ts`, ADR 0045); `docs/breaking-changes.md` nennt die umbenannten Profile.

Erhoben read-only im Branch `feature/agenten-zugriff`. Pfade relativ zu `src/`. „Inf.“ = abgeleitet, kein Kommentar im Code. Gemeint sind die Freigabeprofile, die bestimmen, was ein Agent ohne Rückfrage darf; nicht die Profile der Agenten in der Inbox (Rolle, Vorlage, Empfänger).

Es gibt zwei Profilsätze und eine dritte, durchgereichte Liste. Jeder Anbieter bildet die Profile selbst auf Flags, Einstellungen oder RPC-Werte ab; nichts davon ist einstellbar, nur die Wahl des Profils.

## Die Sätze

| Satz | Werte | Schema | Wer wählt |
|---|---|---|---|
| Chat-Profile (nativer Chat) | `read-only`, `approval`, `workspace`, `bypass`; dazu die Unterwahl `shell` (Befehle nur mit Rückfrage, nur bei `approval`) | `shared/sessions/native-values.ts:15`; Auswahl je Fähigkeit `shared/sessions/native-provider.ts:77-86` | Nutzer im Chat (`renderer/src/sessions/native-options.ts:55-66`, `composables/use-native-options.ts:97-101`) |
| Turn-Profile (Agenten-Turn: Autopilot, Inbox, Antwort nur lesend) | `read-only`, `edit`, `full` | `shared/agent-provider.ts:39` (`capabilityProfileSchema`) | fest im Code oder im Profil des Inbox-Agenten (`shared/agent-inbox/profile-edit.ts:34`) |
| Modi von `claude --bg` und Terminal | `manual`, `acceptEdits`, `plan`, `auto`, `dontAsk`, `bypassPermissions` (Claudes eigene Modi, durchgereicht) | `shared/new-session.ts:35` | Nutzer im Dialog „Neue Session“ |
| Modi von `agy` interaktiv | `auto`, `accept-edits`, `plan` | `shared/agent-provider.ts:15` (`GEMINI_MODES`) | Nutzer im Dialog |

## Chat-Profile je Anbieter

| Profil | Claude (`main/adapters/claude-native/request.ts`) | Codex (`main/adapters/codex/turn.ts:21-38`, RPC) | Ollama (`main/adapters/ollama/`) |
|---|---|---|---|
| angeboten wenn | `read-only` immer, `approval` bei bestätigter Freigabe, `workspace`/`bypass` bei bestätigten Modi (`request.ts:20-27`) | nur `read-only` (`codex/catalogue.ts:63`) | `read-only`, `approval` (`ollama/provider.ts:104`) |
| `read-only` | `--permission-mode default` (`request.ts:56-60`), `--tools` nur Lesewerkzeuge, `--disallowedTools Bash,Edit,Write` (`:81-102`), `--settings.permissions` mit `deny` (`:118-124`) | `approvalPolicy: never` (oder `untrusted` bei aktiver Shell, „stets abgelehnt“), `sandboxPolicy: { type: readOnly, networkAccess: false }` | keine schreibenden Werkzeuge angeboten, Systemprompt ohne Schreiben (`ollama/conversation.ts:130-137`) |
| `approval` | wie oben, `ask: [Edit, Write]`, mit `shell` auch `Bash` (`request.ts:64-69`); Freigabe über `--permission-prompt-tool stdio` | Inf.: wie `read-only` (Codex bietet `approval` nicht an) | Werkzeuge mit Rückfrage; `shell` → `unsupported` (`conversation.ts:76-77`) |
| `workspace` | `--permission-mode acceptEdits`, `allow: [Edit, Write]` (`request.ts:57,66`) | `approvalPolicy: never`, `sandboxPolicy: workspaceWrite` mit `writableRoots: [cwd]`, ohne Netz, ohne Tmp (`turn.ts:22-31`); Inf.: heute nicht erreichbar, weil nicht angeboten | `unsupported` |
| `bypass` | `--permission-mode bypassPermissions --allow-dangerously-skip-permissions`, ohne `--restricted` (2.1.347 lehnt die Kombination ab, `request.ts:89-91,106-108`), `allow: [Edit, Write, Bash]` | nicht abgebildet | `unsupported` |
| Prüfungen des Protokolls | Die CLI muss im `init` den Modus melden (`request.ts:56`, Kommentar in `:55`); `validOptions` lässt `shell` nur mit `approval` zu (`:153-157`) | Antwort auf `thread/start`/`thread/resume` muss `approvalPolicy: never` und `sandbox: readOnly, networkAccess: false` zurückgeben, sonst `invalid-result` (`codex/runtime.ts:125-129,146-151`) | – |

Die abgeschlossene Prüfung (`sealed`) setzt unabhängig vom Profil `--tools ''`, Modus `default`, leeres MCP (`request.ts:82-86`).

## Turn-Profile je Anbieter

| Profil | Claude (`main/adapters/claude-provider/turns.ts`) | Antigravity (`main/adapters/gemini-provider/turns.ts:48-51`) |
|---|---|---|
| `read-only` | `--permission-mode plan` (`:62`), `--tools Read,Glob,Grep` (`:89`), Regeln `blockReads/WritesOutsideWorkingDirectories` (`:63-69`) | `--mode plan` |
| `edit` | `--permission-mode acceptEdits`, `--tools Read,Glob,Grep,Edit,Write` | `--mode accept-edits` |
| `full` | `--permission-mode dontAsk`, kein `--tools`, Regeln aus `settings.json` des Nutzers zur Laufzeit (`:137`, `claude-provider/turn-settings.ts:109-120`; zu groß oder unlesbar → keine Regeln) | `--mode auto` |
| immer | `--permission-prompts none` (`:76-79`), MCP-Werkzeuge über `--allowedTools` oder `--disallowedTools mcp__*` (`:57-58`) | – |

## Wer ein Profil fest setzt

- Autopilot: `edit` (`main/autopilot/ticket-turn.ts:37`).
- Antwort nur lesend und Studio: `read-only` (`main/providers/read-only-reply.ts:69`).
- Inbox: Postfächer immer `read-only` (`main/agent-inbox/profile-writer.ts:43`), Austausch `read-only` (`exchange.ts:185`), Entwurf `read-only` (`dispatch-plan.ts:87`); Fortsetzen und Zustellen verzweigen auf `read-only` (`continuation.ts:92`, `dispatch-plan.ts:109`), ein Wechsel des Profils beginnt neu (`delivery-input.ts:154`, `delivery-turn.ts:176`).
- Regeln der Umgebung: eine Regel `readOnly` lässt im Chat nur `read-only` zu und sperrt Turns ganz (`shared/sessions/provider-policy.ts:41-43,50-53`; Kommentar „Der Planmodus eines Turns garantiert keine native Sandbox“). Das Profil geht über `ProviderUse` in die Prüfung (`main/providers/policy.ts:63`).

## Warnungen und Bestätigung

- `bypass` im Chat: Zeile mit `bypassHint` (`renderer/src/sessions/native-options.ts:64-65`); angeboten nur bei bestätigtem Merkmal `bypass` (`native-provider.ts:85`).
- `bypassPermissions` im Dialog: `bypassWarning` (`renderer/src/sessions/new-session-options.ts:67`), rot in Einstellungen und Zusammenfassung (`components/dialogs/NewSessionSettings.vue:71`, `NewSessionSummary.vue:25`).
- Einen eigenen Bestätigungsschritt (Dialog) für `bypass` gibt es heute nicht: `changeAccess` setzt das gewählte Profil sofort (`renderer/src/composables/use-native-options.ts:111-113`, `selectable` `:97-101`); die Bestätigung ist die ausdrückliche Wahl mit Warnung und roter Darstellung.

## Auffälligkeiten

1. Zwei Sätze mit überlappender Bedeutung: `workspace` (Chat) und `edit` (Turn) meinen beide „Dateien ohne Rückfrage ändern“, `bypass` und `full` beide „ohne Rückfrage, auch Befehle“, aber verschieden abgebildet (`full` nimmt die Regeln des Nutzers, `bypass` nicht).
2. `read-only` ist nicht gleich stark: Claude-Chat sperrt Werkzeuge, Codex hat eine Sandbox, Claude- und agy-Turns nur den Planmodus; deshalb sperrt eine Regel `readOnly` die Turns.
3. Codex bildet `workspace` ab, bietet es aber nicht an; `bypass` fehlt.
4. Die Modi von `--bg` und `agy -i` sind die Wörter der CLIs, nicht Minimaps Profile.
5. Feste `read-only` an sechs Stellen der Inbox und des Studios verlassen sich auf die Bedeutung „schreibt nicht“.
6. Keine Abbildung ist einstellbar; Tests auf die genauen Flags: `claude-native/{request,permission-modes}.test.ts`, `claude-provider/turns.test.ts`, `gemini-provider/turns.test.ts`, `codex/provider.test.ts`, `ollama/provider.test.ts`, Regeln der Umgebung in `ipc/routes/native-git.test.ts`.
