---
stage: verify
---
# 120: Logs als Strom: JSON-Zeilen auf stdout, Stufen, Kennung je Vorgang

**Früher:** `architecture/120`

**What to build:** Der Logger schreibt jede Zeile als JSON in die Datei und auf stdout, mit Stufen `error`, `warn`, `info`, `debug` (nur mit `MINIMAP_LOG_LEVEL=debug`) und einer Kennung je Vorgang, die der Router je Anfrage vergibt.

**Type:** task

**Blocked by:** 119

**Status:** ready-for-agent

Plan: [12-Factor](../specs/twelve-factor.md), [docs/twelve-factor.md](../../../docs/twelve-factor.md).

## Abnahmekriterien

- [x] Port `Logger` um `warn` und `debug` ergänzt; Datei mit Rotation bleibt.
- [x] `info`-Zeilen für Start, Beenden, Fenster auf und zu, Terminal-Start und -Ende, ohne Inhalte von Nutzern (Test gegen Inhalte aus Terminals und Transkripten).
- [x] Kennung je Vorgang in jeder Zeile, die während einer Anfrage entsteht.
- [ ] Eine gepackte App unter Windows ohne Konsole läuft unverändert.

## Comments

2026-12-16: Gebaut in Welle 2, Prüfung am Ende (Commits 74cec28c0, 919037a93, 3c3aa3e1d). check:fast gegen origin/main: 12017 bestanden, 1 Fehler im unveränderten `EndedList.test.ts` (Reihenfolge über `Date.now()`, wackelte schon in Welle 2), in 13a2c952f mit fester Zeit behoben. Kriterium 4 (gepackte Windows-App ohne Konsole) von Hand: Start per Doppelklick, `main.log` mit JSON-Zeilen; `Minimap.exe | more` mit früh geschlossener Pipe stürzt nicht ab. Entscheidungen: `processLog` in `src/main/diagnostics/logger.ts` (compose an der Grenze); Kennung je Anfrage über `AsyncLocalStorage` in `request-context.ts`, Router mit optionalem `withRequest`; Fehlerzeilen als JSON auf stdout statt stderr, Stack auf der Konsole gekürzt; `env.invalid` bleibt `info`; mit `MINIMAP_LOG_LEVEL=warn` fällt auch `app.start` weg; `forwardLogs` im E2E-Harness liest `level` aus dem JSON. Offen: `src/main/page/publish.ts` und der Router schreiben Fehler von Nachrichten weiter direkt mit `console.error` (kein JSON, nicht in der Datei).

2026-12-16 (Orchestrator, Abschluss): Prüfungen auf dem integrierten Stand: lokal `quality:change -- --base origin/main` ohne Befund, `check:fast -- origin/main` grün (12147 bestanden); die CI (`checks.yml`) trägt der Orchestrator nach. Reviews (Spec, Integration, Standards): kein P0, P1 und P2 behoben. Review-Fixes: d1fb3ec95 (lang lebende Arbeit trägt nicht die Kennung ihrer Anfrage), 6ee4c6176 und 52d70e3a3 (Router schreibt einen gescheiterten Hinweis ins Protokoll, „Hinweis <Kanal>“), ac691d457. Offen: Kriterium 4 (gepackte Windows-App ohne Konsole, nur auf Windows prüfbar). Von Hand: gepackte Windows-App ohne Konsole.

2026-12-16 (Orchestrator, CI): `checks.yml` auf `feature/pr85-bau` (Lauf 49864779830): Schnellprüfung, ESLint, Unit-Tests mit Coverage, Build mit Budget, fallow mit Coverage und Node 26 grün; Plattform Windows grün im zweiten Versuch (erst zwei Fälle in `App.test.ts` wackelig, unverändert, zuvor grün), samt Rauchtest des Pakets; Plattform macOS bekam keinen Runner (nach 15 min ohne Schritt abgebrochen) und ist offen.

2026-12-17 (Orchestrator, nach Merge von main): `checks.yml` auf f036b65d1 (Lauf 49932637159) ganz grün, auch Plattform macOS und Windows; `read-model.test.ts` der Inbox scheiterte einmal, unverändert vom Lauf, im Wiederholungslauf grün. E2E Linux läuft im PR.
