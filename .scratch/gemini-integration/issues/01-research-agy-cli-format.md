# 01: Research — Antigravity CLI (agy) Datenformat, Auth und Stream-JSON prüfen

**What to build:** Belastbare technische Fakten zur lokalen Antigravity CLI (`agy`) sammeln, damit der Gemini-Adapter für interaktive Sessions, lokale Konversationen und Agent-Inbox-Turns ohne Raten gebaut werden kann.

**Type:** research

**Status:** resolved

## Fragestellungen

1. **Verfügbarkeit & Anmeldung (`authStatus`)**: Wie lässt sich ohne Modellaufruf zuverlässig unterscheiden, ob `agy` nicht installiert, installiert aber abgemeldet (`signed-out`) oder angemeldet (`signed-in`) ist (auf macOS, Windows, Linux)?
2. **Modelle (`agy models`)**: Welches Ausgabeformat liefert `agy models` (Text oder JSON) und welche Modell-IDs/Aliase akzeptiert `--model`?
3. **Gespeicherte Unterhaltungen (`agy conversations list` & lokale Dateien)**: Wie listet `agy` bestehende Unterhaltungen, wo steht deren Arbeitsordner (`cwd`), Titel und Änderungszeitpunkt, und wie liegen Transkripte unter `~/.gemini/antigravity-cli/brain/<id>/` vor (Format von `transcript.jsonl`, Eignung für Leseansicht und Status-Erkennung)?
4. **Interaktiver Start & Fortsetzen**: Wie verhalten sich `agy`, `agy -i "<prompt>"`, `agy --resume <id>`, `--model`, `--mode` und `--effort` in einem PTY (Startmarker, Beenden per Signal, Erkennen der neuen Conversation-ID)?
5. **Turn-Modus (`--print --output-format stream-json`)**: Welches exakte NDJSON-Event-Format liefert `agy --print --output-format stream-json` (inkl. `--json-schema`, `--resume`, Usage-Daten, Fehlerfällen wie Rate-Limit/Auth und Abbruch)?

## Abnahmekriterien

- [x] Alle fünf Fragestellungen sind anhand echter `agy`-Läufe und der offiziellen CLI-Dokumentation beantwortet.
- [x] Die Ergebnisse sind strukturiert unter `.scratch/gemini-integration/research/agy-cli.md` (mit Beispiel-Ausgaben) festgehalten.
- [x] Risiken oder Plattform-Unterschiede (macOS/Windows/Linux) sind klar benannt.

## Comments

- Research gegen `agy` 1.5.30 (`/opt/homebrew/bin/agy`) durchgeführt und vollständig unter `.scratch/gemini-integration/research/agy-cli.md` dokumentiert. Wichtigste Erkenntnisse: `agy login --status` (Exit 0/1), `agy models` (2-Spalten-Text), `history.jsonl` liefert `conversationId -> workspace (cwd)`, Transkripte unter `brain/<id>/.system_generated/logs/transcript.jsonl`, `--print=<prompt>` erfordert den Prompt direkt als Flag-Wert, `stream-json` liefert sauberes NDJSON (`init`, `step_update`, `result` inkl. `structured_output`).
