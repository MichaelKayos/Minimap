# Ollama-Aufzeichnungen

Bereinigte Antworten eines echten Ollama 0.40.24 unter Linux x64 (19. Dezember 2026, ollama-integration/01 und /04). Der Ollama-Fake unter `tests/fakes/ollama-server.ts` spielt sie ab (G24).

- `version.json`: `GET /api/version`.
- `tags.json`: `GET /api/tags` mit `qwen3:1.7b` (completion, tools, thinking), `llama3.2:1b` (completion, tools) und `gemma3:1b` (nur completion).
- `show-<modell>.json`: `POST /api/show`; ohne Lizenz, Modelfile, Vorlage und Tokenizer-Listen. `show-qwen3_4b.json` stammt von Ollama 0.40.25 unter Windows (25. Dezember 2026): Das Modell denkt immer, `thinking.values` nennt kein `false`.
- `chat-tool.request.json`, `chat-tool.ndjson`, `chat-tool-llama.ndjson`: Chat mit Werkzeug `read_file`, ein vollständiger Aufruf je Antwort.
- `roundtrip.json`: Antwort nach Rückgabe des Werkzeugergebnisses.
- `think.ndjson`: Chat mit `"think":true`, gekürzt (Denkschritte, Text, Abschluss).
- `abort.ndjson`: der Anfang eines Streams, den der Client abbrach; ohne Abschlusszeile.
- `error-no-tools.json`, `error-no-thinking.json` (beide HTTP 400), `error-model-missing.json` (HTTP 404).
