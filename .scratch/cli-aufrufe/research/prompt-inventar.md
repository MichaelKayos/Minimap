# Inventar: Wie Minimap Prompts und Eingaben für Modelle baut (Stand 2026-12-21)

> **Stand vor der Migration.** Dieses Inventar hält fest, wie Minimap Prompts vor `cli-aufrufe/14` baute (Branch `feature/agenten-zugriff`, 21. Dezember 2026). Seitdem steht jeder Wortlaut im Katalog der Prompttexte `src/shared/prompts/` (ADR 0046) und ist unter `fixtures/prompts/` aufgezeichnet; die Aufzeichnungen und `docs/breaking-changes.md` nennen, was sich geändert hat. Die Datei bleibt Beleg des alten Stands.

Erhoben read-only im Branch `feature/agenten-zugriff`. Es gibt kein gemeinsames Modul; Prompts entstehen an rund 18 Stellen. Kein `--system-prompt`/`--append-system-prompt` wird gesendet. Die einzigen Prompt-Dateien sind die Setup-Vorlagen `src/shared/setup/content/{de,en}/*.md`. „Inf.“ = abgeleitet.

## Übersicht

| Quelle | Anbieter | Teile | Wo der Wortlaut liegt | Grenzen / Schutz | Heute einstellbar | Tests |
|---|---|---|---|---|---|---|
| Claude-Chat nativ (`adapters/claude-native/request.ts:183` `promptText`, `contextBlock` :161) | Claude | Nutzertext, Verweise als JSON-Textblöcke, Bilder base64, Skill-Anweisungen aus `.claude/skills/<id>/SKILL.md` | nur JSON-Schlüssel | 16 MiB gesamt (`shared/sessions/native-context.ts:4`), NUL → Ablehnung, Bild-Magic-Bytes, Prompt ≤ 100 000 Zeichen (`contract/values.ts:18`), ≤ 50 Verweise, Slash-Befehle aus | nur Skills | `claude-native/request.test.ts`, `project-skills.test.ts`, `sessions/native-context*.test.ts` |
| Abgeschlossene Prüfung (`claude-native/sealed-review.ts:20`) | Claude | Aufgabe + JSON-Material | `shared/workflow/independent-review.ts:45` (de/en) | ohne Werkzeuge, Temp-Ordner, 10 min | nein | `sealed-review*.test.ts` |
| Anbieter-Turn (`adapters/turn-stream.ts:35-44`, `claude-provider/turns.ts:142`) | Claude (stdin), agy (`--print=`) | `PROVIDER_CONTEXT` + Prompt, `--json-schema DECISION_JSON` (:18) | Englisch inline | 64 KiB, schneidet das Ende ab, kann ein Zeichen teilen | nein | `claude-provider/turns.test.ts`, `gemini-provider/turns.test.ts` |
| Inbox (`agent-inbox/delivery-policy.ts:138`, `managed-context.ts:15`) | Claude, agy | Rolle (`profile.body`), Vorlage, Auftrag, Verweise, Verlauf | Englisch inline („Role:“, „Allowed recipients:“, Werkzeugsatz :45) | alt 64 KiB; verwaltet je Abschnitt, Auszug Kopf + `[…]` + Ende | `profile.body`, Vorlage | `managed-context.test.ts`, `delivery-policy.test.ts` |
| Autopilot (`autopilot/start-ticket.ts:~176-212`, `ticket-turn.ts`) | Claude | gefüllte Vorlage + Worktree-Absatz | `shared/workflow/builtin-templates.ts` `autoParts`; Vorlagendateien | Vorlage ≤ 10 000 | ja (`auto-*`) | Autopilot-Tests, `board.prompts.test.ts` |
| `claude --bg` Start / Antwort (`shared/claude/claude-cli.ts:99`, `claude-provider/background-turns.ts:58`) | Claude | Nutzertext nach `--` | – | NUL entfernt, `--`, Leerzeichen nach einzelnem Wort; Antwort ≤ 32 000 B, UUID | nein | `claude-cli.test.ts`, `background-turns.test.ts` |
| Codex `turn/start` (`adapters/codex/context.ts:35-79`) | Codex | Verweise als JSON + `\n`, Bilder als Data-URL, `skill`-Elemente, `/x` → `$x` | Regex inline | nur Schema-Grenzen, kein NUL-Schutz | nein | `codex/provider.test.ts:398` |
| Codex-Terminal (`codex/terminal.ts:44`) | Codex | `-- <prompt>` | – | NUL abgelehnt, kein Einzelwort-Schutz | nein | `codex/terminal.test.ts` |
| agy interaktiv (`gemini-provider/interactive.ts:38`) | agy | `-i <prompt>` | – | keiner | nein | `interactive.test.ts` |
| Ollama (`adapters/ollama/prompt.ts:21-48`, `conversation.ts:61`, `chat-wire.ts:57`) | Ollama | System (eingebaut + `AGENTS.md` ≤ 16 000), Verweise als JSON-Zeilen, Werkzeuge | Englisch inline | `num_ctx`, keine Skills/Bilder | über `AGENTS.md` | `ollama/loop.test.ts`, `provider.test.ts` |
| Sitzungs- und Einstiegsvorlagen (`shared/workflow/prompt.ts`, `builtin-templates.ts`) | alle (erster Prompt) | Starttext mit Platzhaltern (`{{datei}}`, `{{ticket}}`, `{{auftrag}}` …) | de/en `Record<Language>` + Katalogschlüssel (`workflow.delivery.explainChanges`, `reworkPrompt`) | ≤ 10 000 je Vorlage | ja (`.minimap/templates`, userData `templates`) | `builtin-templates.test.ts`, `board.prompts.test.ts`, `templates.test.ts` |
| Setup-Vorlagen und Init-Session (`shared/setup/content/{de,en}/*.md`, `main/setup/setup.ts:244`) | alle | `.md`-Dateien, `init-session` | Dateien | Versionen je Vorlage | ja (`setup-templates/`) | `setup.test.ts`, `use-setup-run.node.test.ts` |
| Commit-Vorschlag (`shared/git/commit-suggest.ts:161-186`) | Claude | Anweisung + Diff | Englisch inline | Diff ≤ 32 000 an Zeilengrenze; keine Isolationsflags | nein | `commit-suggest.test.ts` |
| Studio Clickdummy/Recherche/Interview (`main/studio/ideation.ts`, `interview-turn.ts`) | Claude/agy über `readOnlyReply` | Anweisungszeilen + JSON-Daten; feste Personas Alex, Robin, Sam | Englisch inline | ≤ 60 000 B, Prüfung auf Zugangsdaten | nein | `studio/ideation.test.ts`, `routes/interviews.test.ts` |
| Workflow-Assistent (`main/workflows/assistant/index.ts:34`) | wie oben | Anweisung + JSON-Graph | Englisch inline | ≤ 24 Änderungen | nein | `workflows/assistant.test.ts` |
| Unabhängige Prüfung (`main/sessions/independent-review.ts:53`) | Claude (abgeschlossen) | Aufgabe + `{brief, revision, sources}` | de/en; Urteilswörter deutsch (werden geparst) | ≤ `MAX_PROMPT`, ≤ 50 Lesevorgänge | nein | `independent-review*.test.ts` |
| Dokument-Prüfprompt (`renderer/src/preview/review-prompt.ts:127-206`) | jeder (Chat oder Terminal) | Anfrage + eingezäunter Kontext | UI-Katalog `reviewPrompt` | Zaunbreite, Steuerzeichen beim Übergeben | nein | `review-prompt.node.test.ts` |
| Rat / Mail (`main/sessions/mail-journal.ts:65`) | native | Rolle, Frage, JSON-Antworten | Katalog `nativeMail.summaryPrompt` + inline | Antwort ≤ 16 000, je 3 600 | Rolle je Ziel | nicht gefunden |
| PTY-Übergabe (`app/workflow-session-delivery.ts:25`, `workflow-prompt.ts:65`) | PTY | Nutzertext, Präfix `Skill <name>` | inline | Steuerzeichen, `!`/`/` am Anfang abgelehnt, Bracketed Paste | Text der Prompt-Knoten | `app/workflow-prompt.test.ts` |
| Werkzeugergebnisse (`adapters/ollama/run.ts:60-66`, `shared/local-agent/tools.ts:126-156`, `main/local-agent/{text,read-tools,write-tools}.ts`, `claude-native/decisions.ts:183`; nachgetragen in cli-aufrufe/42) | Ollama, Claude | Sätze als Nachricht `tool`, Ablehnung im `control_response` | Englisch inline | – | nein | `ollama/loop.test.ts`, `local-agent/*.test.ts`, `decisions.test.ts` |

## Doppeltes und Abweichungen

1. Schutz vor eingebetteten Anweisungen fünfmal leicht anders: `ideation.ts:27`, `interview-turn.ts:17`, Workflow-Assistent, `reviewPrompt.instructions.warning`, `independentReviewTasks`.
2. „Lies CLAUDE.md und docs/agents/issue-tracker.md“ und „eine Frage nach der anderen“ in rund 15 Vorlagen, je de und en.
3. Vier Sprachwege: `Record<Language>` (Vorlagen, Prüfung), UI-Katalog (Prüfprompt, Mail, `explainChanges`), „antworte in der Sprache des Nutzers“ (Studio, Assistent), nur Englisch (Inbox, Ollama, Commit-Vorschlag).
4. Verweise je Anbieter anders: Claude ein JSON-Block je Verweis, Codex JSON + `\n` und Data-URL, Ollama JSON-Zeilen und keine Bilder, Terminal `@pfad`-Zeilen.
5. Skills je Anbieter anders: Claude bettet `SKILL.md` ein, Codex `$name` + `skill`-Element, Ollama lehnt ab, PTY und `--bg` nutzen `/skill` der CLI.
6. Schutz des Startprompts uneinheitlich: `claude --bg` (NUL, `--`, Einzelwort), Codex-Terminal (NUL, `--`), agy `-i` keiner.
7. Kürzen uneinheitlich: Ende ab (`formatTurnPrompt`, kann Zeichen teilen), Ende behalten (alte Inbox), Kopf + Ende (`managed-context`), an Zeilengrenze (Commit), nach 16 000 (`AGENTS.md`), ablehnen über 60 000 B (`readOnlyReply`).
8. Entscheidungsschema doppelt kodiert: Studio-Antworten sind eine Entscheidung, deren `body` wieder JSON ist.
9. Kein Test deckt „welcher Text geht ans Modell“ als Ganzes; für `PROVIDER_CONTEXT`, den alten Inbox-Prompt, `userText` von Ollama und die Codex-Umschreibung fehlen wörtliche Prüfungen (Inf.).
