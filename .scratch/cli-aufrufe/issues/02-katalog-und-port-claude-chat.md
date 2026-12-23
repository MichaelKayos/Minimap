---
stage: verify
---

# 02: Katalog, Zusammensetzung und Port `AgentCli`, mit dem nativen Chat von Claude

**What to build:** Der Aufrufkatalog in `src/shared/cli-calls/`, die reine Zusammensetzung, der Port `AgentCli` und der Startdienst `src/main/cli-calls/`; als erste Wege laufen `claude.chat` und `claude.sealed-review` darüber, mit genau den heutigen Argumenten.

**Type:** task

**Blocked by:** 01

**Status:** ready-for-agent — die Arbeit an `claudeSafeMode` kommt über einen Merge von `feature/agenten-zugriff` in `feature/cli-aufrufe`; erst deren Stand ist die Grundlage der Aufzeichnung

## Abnahmekriterien

- [x] Katalog mit Einträgen `flag`, `config`, `settings-key`, `env`, `rpc` und Rollen `protocol`, `policy`, `call`, je Eintrag `id`, Vorgabe und Schlüssel im Katalog der Texte (de und en); `--safe-mode` ist `policy` mit Vorgabe „entfernt“; die Allowlist und Minimaps eigene Variablen (`MINIMAP_MCP_TOKEN/_PORT`, `MINIMAP_AGENT_TOKEN/_DOOR`) sind `env` mit Rolle `protocol`, Tokens `secret`.
  - Prüfung: standard · Unit-Test des Katalogs: jede ID eindeutig, jeder Text in beiden Sprachen · manual
  - Beleg: test · catalog.test.ts: eindeutige IDs, Texte de/en, safe-mode als policy, Allowlist und MINIMAP_* als protocol, Tokens secret · 7d8ee0892
- [x] `composeCall` ist rein und liefert `CallPlan` oder `Refused<CliCallReason>` aus der geschlossenen Menge der Spec; keine Ausnahme. Es nimmt schon Zusatzvariablen je Weg als Eingabe (leer bis 08) und setzt Protokollvariablen zuletzt; ein Name, der eine feste Variable trifft, ergibt `flag-locked`.
  - Prüfung: standard · Tests je Grund, dazu: Zusatzvariable `MINIMAP_AGENT_TOKEN` → `flag-locked`, `HTTPS_PROXY` steht in `env` · manual
  - Beleg: test · compose.test.ts: je Grund, MINIMAP_AGENT_TOKEN → flag-locked, HTTPS_PROXY in env, wirft nie · 7d8ee0892
- [x] `claude.chat` und `claude.sealed-review` starten über den Startdienst; `adapters/claude-native/request.ts` und `sealed-review.ts` bauen keine Argumente und keine Umgebung mehr selbst. Den Prompt nimmt der Startdienst als `ComposedInput` (bis 16 aus dem heutigen Code, unverändert).
  - Prüfung: review · Kein `spawn` und keine Argumentliste mehr in den Adaptern (Suche im Code) · manual
  - Beleg: commit · Suche: kein spawn und keine Argumentliste in claude-native/request.ts und sealed-review.ts · 6f62f8131
- [x] Der Aufruf ist Argument für Argument der Stand nach der Arbeit an `claudeSafeMode` (dort ist `--safe-mode` eine Option, Vorgabe aus): aufgezeichnet vor dieser Migration unter `fixtures/cli-aufrufe/`, der Wortlaut des Prompts als undurchsichtiger Wert `<prompt>` (den prüft das Prompt-Modul, 16), die Tests aus `tests/unit/main/adapters/claude-native/` bleiben ohne Änderung der Erwartung grün.
  - Prüfung: standard · Vergleichstest gegen die Aufzeichnung · manual
  - Beleg: test · claude-recording.test.ts: 16 Fälle Chat und Prüfung byte-gleich zur Aufzeichnung über den Startdienst · 7d8ee0892
- [x] Bis 08 nimmt die Zusammensetzung die Einstellung `claudeSafeMode` als Eingabe für den Eintrag `safe-mode`; eingeschaltet setzt der Chat `--safe-mode` wie vor der Migration.
  - Prüfung: standard · Test mit `claudeSafeMode` an und aus · manual
  - Beleg: test · safe-mode.test.ts, compose.test.ts: --safe-mode nur mit Option (seit 08 aus cli-calls.json) · 7d8ee0892
- [x] Die Pflichtliste für `--help` entsteht aus der wirksamen Zusammensetzung; ohne `--safe-mode` wird es nicht verlangt.
  - Prüfung: standard · Test mit Hilfetext ohne `--safe-mode`: Chat bleibt verfügbar · manual
  - Beleg: test · safe-mode.test.ts: Hilfe ohne --safe-mode, Chat bleibt verfügbar; compose.test.ts requiredFlags · 7d8ee0892
- [x] Der veraltete Kommentar „no MCP servers offered to the CLI“ ist weg.
  - Beleg: commit · Suche nach „no MCP servers offered“ in src, tests, docs ohne Treffer · 6f62f8131

- [x] Nachtrag 2026-12-22 (Q47): `--strict-mcp-config` und die Zeilen `tools` jedes Profils auf `claude.chat` (und der Prüfung ohne Werkzeuge) sind Protokoll; eine gespeicherte Abweichung davon fällt beim Lesen weg und steht als `cli-calls.invalid` im Protokoll. Die Pflichtliste für `--help` nimmt die gespeicherten Abweichungen des Wegs (ein entferntes Flag wird nicht verlangt, `safe-mode` der Prüfung verlangt `--safe-mode`).
  - Prüfung: standard · Kommentar fehlt · manual
  - Beleg: test · chat-protocol.test.ts: strict-mcp-config und tools fest, fallen mit cli-calls.invalid weg; required-flags.test.ts: Pflichtliste nach Abweichungen · 7d8ee0892

## Comments
- 2026-12-21 (Umsetzung, Writer): Katalog in `src/shared/cli-calls/` (`types.ts`, `claude.ts`, `catalog.ts`, `compose.ts`) mit den Wegen `claude.chat` und `claude.sealed-review`, Texte unter `cliCalls.entries` (de, en); `composeCall` rein mit `CallPlan` oder `Refused<CliCallReason>`, `requiredFlags` als Pflichtliste für `--help` aus der wirksamen Zusammensetzung. Port `AgentCli` und Typ `CliCalls` in `src/main/ports/agent-cli.ts`, umgesetzt über `printClaude` in `src/main/adapters/platform/agent-cli.ts`; Startdienst `createCliCalls` in `src/main/cli-calls/` (Zone in `.fallowrc.main.jsonc`). Weil Adapter keine Funktion importieren dürfen, gibt `host-parts.ts` den Startdienst an `nativeClaudeProvider` (neuer letzter Parameter `calls`) und `sealedReview`; Tests der Anbieter bauen ihn mit `tests/fakes/cli-calls.ts` über ihrem Ersatz von `print` (nur Aufbau geändert, keine Erwartung). Aufzeichnung vor der Migration unter `fixtures/cli-aufrufe/` (13 Fälle), seither über den Startdienst verglichen. `--safe-mode` ist der Richtlinieneintrag `safe-mode` (Vorgabe entfernt), bis 08 aus `claudeSafeMode`; die Prüfung nimmt die Einstellung wie bisher nicht. Die Allowlist `CLAUDE_PRINT_ENVIRONMENT` steht jetzt im Katalog, `printEnvironment` liest sie dort. Proben und Anmeldung (`isolated` in `access.ts`, `quota/claude.ts`) bleiben für 03; Tokens und Endpunkt setzen weiter `withAgentEnvironment`/`withPrintSessionTokens` nach den Variablen des Aufrufs.
- 2026-12-22 (Fixer, Review PR #315): Q47 umgesetzt: `--strict-mcp-config` Protokoll auf Chat und Prüfung (`src/shared/cli-calls/claude.ts`), Zeilen `tools` fest (`fixedEntries` in `profiles.ts`); gespeicherte Abweichungen davon fallen mit `cli-calls.invalid` weg (`tests/unit/shared/cli-calls/chat-protocol.test.ts`). Die Pflichtliste nimmt die gespeicherten Abweichungen über `CliCalls.overrides` (`adapters/claude-native/protocol.ts`, `required-flags.test.ts`). Nachtrag offen bis CI grün.
- 2026-12-23 (Übergabe zur Prüfung): gebaut in 31f921931, 8e9054c38, 6f62f8131, 426edf3b9, 47dc93ade; dazu a8e76e325 (Q47), 4f64f68eb, d64afed89. CI grün auf 7d8ee0892 (Lauf 51204486755). Bekannte Flakes: Windows-Paket-Rauchtest (App nach 15 s nicht beendet) und macOS vitest 15-min-Zeitlimit, beide im Wiederholungslauf grün. Abgehakt 8 von 8; Spalte auf Prüfung (`verify`) gesetzt, Status unverändert.
  - Von Hand prüfen: abgesicherten Modus in der App einschalten: Chat startet mit `--safe-mode` und ohne den Server `minimap`; eine echte `cli-calls.json` mit entferntem `strict-mcp-config`: Zeile `cli-calls.invalid` im Protokoll; nicht live geprüft: die echte Claude-CLI mit beiden MCP-Servern zugleich.
