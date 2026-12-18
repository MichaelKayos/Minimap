# Research: Antigravity CLI (`agy`) — Datenformat, Auth und Stream-JSON

Stand: 14. Dezember 2026, geprüft gegen lokal installierte `agy` Version `1.5.30` (`/opt/homebrew/bin/agy`, macOS Apple silicon) sowie die eingebaute CLI-Referenz (`antigravity-guide`).

## 1. Verfügbarkeit & Anmeldung (`authStatus`)

- **Binary-Prüfung**: `agy --version` liefert z. B. `1.5.30` (Exit 0). Scheitert der Aufruf mit `ENOENT` (Binary nicht im `PATH`), gilt der Anbieter als `unavailable`.
- **Auth-Status ohne Modellaufruf**:
  ```bash
  agy login --status
  ```
  - Exit-Code `0`: angemeldet (`signed-in`), stdout z. B.:
    ```text
    Signed in as mkayos101@gmail.com (Google OAuth).
    ```
  - Exit-Code `1`: abgemeldet (`signed-out`). Hinweis für den Nutzer: `agy login`.
- **Plattform-Hinweise**:
  - macOS/Linux: Binary typischerweise unter `/opt/homebrew/bin/agy` oder `~/.gemini/antigravity-cli/bin/agy` im `PATH`.
  - Windows: `agy.exe` / `agy.cmd` über `HostPlatform` auflösen (analog zu `claude`).
  - Datenverzeichnis: `~/.gemini/antigravity-cli/` (auf Windows `%USERPROFILE%\.gemini\antigravity-cli\`).

## 2. Modelle (`agy models`)

- Aufruf: `agy models` (keine JSON-Option; `--help` zeigt nur `-h`/`--help`).
- Ausgabeformat: Vorangestellter Spinner mit `\r` (`⠋ Fetching available models...`), danach zeilenweise zwei Spalten, getrennt durch mindestens zwei Leerzeichen: `<model-id>  <Display Name>`.
- Beispiel-Ausgabe (echter Lauf):
  ```text
  gemini-4-neon-high             Gemini 4 Neon (High)
  gemini-4-neon-xhigh            Gemini 4 Neon (XHigh)
  gemini-4-neon-medium           Gemini 4 Neon (Medium)
  gemini-4-neon-low              Gemini 4 Neon (Low)
  gemini-4-carbon-medium         Gemini 4 Carbon (Medium)
  gemini-4-carbon-high           Gemini 4 Carbon (High)
  gemini-4-carbon-low            Gemini 4 Carbon (Low)
  gemini-4-hydrogen-high         Gemini 4 Hydrogen (High)
  gemini-4-hydrogen-xhigh        Gemini 4 Hydrogen (XHigh)
  gemini-4-hydrogen-medium       Gemini 4 Hydrogen (Medium)
  gemini-4-hydrogen-low          Gemini 4 Hydrogen (Low)
  gemini-pro-orchestrator-neon   Orchestrator (Neon)
  gemini-pro-orchestrator        Orchestrator (Carbon)
  gemini-pro-orchestrator-argon  Orchestrator (Argon)
  claude-opus-5-5-low            Claude Opus 5.5 (Low)
  claude-opus-5-5-medium         Claude Opus 5.5 (Medium)
  claude-opus-5-5-high           Claude Opus 5.5 (High)
  claude-sonnet-5-5-low          Claude Sonnet 5.5 (Low)
  claude-sonnet-5-5-medium       Claude Sonnet 5.5 (Medium)
  claude-sonnet-5-5-high         Claude Sonnet 5.5 (High)
  ```
- Parser-Regel: Steuerzeichen/Spinner-Präfixe (`\r` + ANSI) entfernen, leere Zeilen überspringen, Zeilen per `/^([a-z0-9._-]+)\s{2,}(.+)$/i` parsen.
- `--model <id>` akzeptiert die Modell-IDs aus der linken Spalte.

## 3. Gespeicherte Unterhaltungen & lokale Dateien

### 3.1 CLI-Auflistung (`agy conversations list --limit 0`)
- Flags: `--limit 0` (alle), `--sort size|age`.
- Beispiel-Ausgabe:
  ```text
  Saved conversations: 18 (total 47.5 MB)

  ID                                    SIZE    MODIFIED          STATUS  TITLE
  4e9e6c67-2817-46bd-9cc8-7cd790ea6cae  8.5 MB  2026-12-13 22:56  idle    Continue Git Integration Implementation
  64643091-2b49-4644-861c-1253304bdb1b  3.8 MB  2026-12-13 22:42  idle    (untitled)
  4b8bd2e2-ffdc-450c-b141-053dd203c54b  2.7 MB  2026-12-14 14:27  active  Implement Gemini Integration Feature
  ```
- `STATUS` ist `active` oder `idle`; `TITLE` kann `(untitled)` sein.

### 3.2 Arbeitsordner (`cwd`) via `~/.gemini/antigravity-cli/history.jsonl`
- `agy conversations list` enthält keinen Arbeitsordner (`cwd`).
- Die Zuordnung `conversationId -> workspace (cwd)` liegt direkt als lesbares JSONL in `~/.gemini/antigravity-cli/history.jsonl`:
  ```json
  {"display":"...","timestamp":1797254672234,"workspace":"/Users/michael/Documents/Projekte/AI","conversationId":"4b8bd2e2-ffdc-450c-b141-053dd203c54b"}
  ```
- Vorteile: Keine SQLite-Abhängigkeit (im Gegensatz zu `conversation_summaries.db`), rein passives Lesen, Valibot-Validierung pro Zeile.

### 3.3 Transkripte unter `~/.gemini/antigravity-cli/brain/<id>/.system_generated/logs/transcript.jsonl`
- Struktur pro Zeile (NDJSON):
  - `step_index`: Nummer (`number`)
  - `source`: `"USER_EXPLICIT"` | `"MODEL"` | …
  - `type`: `"USER_INPUT"` | `"PLANNER_RESPONSE"` | `"GENERIC"` | …
  - `status`: `"DONE"` | …
  - `created_at`: ISO-8601-Zeitstempel
  - `content`: Textinhalt (bei `USER_INPUT` ggf. in `<USER_REQUEST>…</USER_REQUEST>` gewrappt; bei `GENERIC` Tool-Ausgaben)
  - `model`: Modell-ID (bei `PLANNER_RESPONSE`)
  - `thinking`: optionaler Denktext
  - `tool_calls`: optionales Array `{ name: string, args?: Record<string, unknown> }`
  - `input_tokens`, `cache_read_tokens`, `output_tokens`: Token-Zähler
- Eignung für Leseansicht (`HistoryEntry[]`):
  - `USER_INPUT` → Nutzer-Nachricht (`role: 'user'`), `<USER_REQUEST>`-Tags sauber entfernen.
  - `PLANNER_RESPONSE` mit `content` / `tool_calls` → Assistenten-Nachricht (`role: 'assistant'`).
- Änderungsbeobachtung: Dateiwächter auf `~/.gemini/antigravity-cli/brain/` (bzw. `transcript.jsonl`) und `history.jsonl`.
- Status-Erkennung (passiv): Kombination aus PTY-Lebenszyklus (für eigene Minimap-Terminals), `agy conversations list` (`active` vs `idle`) und letztem Transkript-Eintrag (`USER_INPUT` / laufende `tool_calls` → `running`; abgeschlossene `PLANNER_RESPONSE` mit `ask_question`/`ask_permission` → `needs-you`; abgeschlossene Antwort ohne offene Rückfrage → `ready`; Prozess beendet → `ended`).

## 4. Interaktiver Start & Fortsetzen im PTY

- **Neuer Start**: `agy` direkt im Minimap-PTY (Arbeitsordner `cwd` des PTYs bestimmt den Workspace).
- **Relevante Flags**:
  - `--model <id>`
  - `--mode <auto|accept-edits|plan>`
  - `--effort <none|low|medium|high|xhigh|max>`
  - `-i "<prompt>"` / `--prompt-interactive "<prompt>"` (startet interaktiv mit erstem Prompt)
  - `--resume <id>` / `--conversation <id>` / `-r <id>` (setzt bestehende Unterhaltung fort)
  - `--dangerously-skip-permissions` / `--sandbox`
- **Beenden**: `SIGINT`/`SIGTERM` an den PTY-Prozess (oder im TUI `/exit`, `Ctrl+D Ctrl+D`).
- **Neue Conversation-ID erkennen**: Durch Vergleich der Einträge in `history.jsonl` / `brain/<id>/` für denselben `cwd` nach dem Start (analog zur bestehenden Session-Zuordnung beim Starten).
- **Wichtig**: Im Unterschied zu Claude Code unterstützt `agy` kein `attach` an laufende fremde Terminal-Sessions (`--bg` / `attach` gibt es nicht). Interaktive Gemini-Sessions laufen daher immer direkt im Minimap-PTY.

## 5. Turn-Modus (`--print` + `--output-format stream-json`)

### 5.1 Wichtiges Flag-Detail
`--print` (`-p`) erwartet den Prompt **direkt als Flag-Wert** (`--print=<prompt>` oder `--print <prompt>`). Steht `--output-format` unmittelbar nach `--print`, interpretiert `agy` `"--output-format"` als Prompt und bricht mit Exit-Code `2` ab!

Korrekter Aufruf:
```bash
agy --output-format stream-json --model <id> --effort <level> --print="<prompt>"
```
Optionale Flags für Agent-Inbox/Autopilot:
- `--resume <id>` für Folge-Turns
- `--json-schema=<schema>` für strukturierte Ausgabe
- `--mode <plan|accept-edits|auto>` und `--dangerously-skip-permissions` für `capabilityProfile`:
  - `read-only` → `--mode plan`
  - `edit` → `--mode accept-edits`
  - `full` → `--mode auto` (Freigabeprüfung bleibt gemäß ADR 0019 erhalten)
- `--print-timeout <duration>` (z. B. `300s`) zusätzlich zum `AbortSignal`
- `--disable-slash-commands` für saubere nicht-interaktive Turns

### 5.2 Exaktes NDJSON-Format (verifiziert)
Jede Zeile ist ein JSON-Objekt mit Top-Level-Feld `event`:

1. **`init`**:
   ```json
   {"event":"init","conversation_id":"6b909245-4935-409f-9ebe-05c5d72b0cc3","init":{"model":"gemini-4-hydrogen-low","cwd":"/Users/michael/Documents/Projekte/AI","tools":[...],"permission_mode":"request-review"}}
   ```
   → Mapping: `session-bound` mit `sessionId = conversation_id`.

2. **`step_update`**:
   ```json
   {"event":"step_update","step_update":{"conversation_id":"...","step_index":1,"state":"DONE","step_type":"agent_response","text_delta":"OK\n","duration_seconds":1.75,"usage":{"input_tokens":13471,"output_tokens":12,"thinking_tokens":10,"cache_read_tokens":0,"total_tokens":13483}}}
   ```
   → Mapping: wenn `text_delta` vorhanden → `text-delta`; wenn `usage` vorhanden → `usage`.

3. **`result`**:
   ```json
   {"event":"result","result":{"conversation_id":"...","status":"SUCCESS","response":"OK\n","structured_output":{"answer":"OK"},"duration_seconds":4.03,"num_turns":2,"usage":{"input_tokens":15698,"output_tokens":52,"thinking_tokens":33,"cache_read_tokens":11480,"total_tokens":15750}}}
   ```
   → Mapping: bei `status === "SUCCESS"` → `usage` (falls vorhanden) + abschließendes `result` mit `text: response` und `structured: structured_output`; sonst `failure`.

### 5.3 Fehlerfälle & Abbruch
- `ENOENT` beim Spawn → `TurnFailureReason: 'not-installed'`.
- `AbortSignal` ausgelöst → Prozess beenden, genau ein `failure` mit `reason: 'canceled'`.
- Deadline überschritten → Prozess beenden, `failure` mit `reason: 'timeout'`.
- stderr / Fehlertext mit Auth-Hinweis (`not signed in`, `login`, `401`, `unauthenticated`) → `reason: 'signed-out'`.
- stderr / Fehlertext mit Rate-Limit (`429`, `rate limit`, `quota`, `RESOURCE_EXHAUSTED`) → `reason: 'rate-limited'`.
- Nicht-Null-Exit ohne `result`-Event → `failure` mit passendem Grund (Fallback `'failed'`).

## 6. Risiken & Plattform-Unterschiede

- **Windows-Pfade in `history.jsonl`**: `workspace` kann Backslashes und Laufwerksbuchstaben enthalten; Vergleich immer über `containsPath` / `cwdMatches` (`src/shared/path-containment.ts`).
- **Spinner-Steuerzeichen in `agy models`**: Müssen vor dem Parsen entfernt werden; bei leerer/fehlerhafter Ausgabe sauberer Fallback auf statische Standard-Liste oder leere Liste ohne Exception.
- **Unbekannte/neue `agy`-Events**: Valibot-Schemas tolerieren unbekannte Felder/Events und ignorieren unparsebare Zeilen statt abzustürzen.
- **Konfigurations-Zurückhaltung**: Minimap liest `~/.gemini/antigravity-cli/history.jsonl` und `brain/<id>/.system_generated/logs/transcript.jsonl` ausschließlich passiv und schreibt niemals in `settings.json` oder sonstige `agy`-Dateien.
