---
stage: verify
---

# 29: Doku und E2E für den einen Server `minimap`

**What to build:** Journeys, Fakes, Tests und Doku, die `minimap-interactions` nennen, gehen auf `minimap` über; ADR 0034 bekommt einen Nachtrag zu `claudeSafeMode`, ADR 0047 wird nach Abnahme „Angenommen“ ([ADR 0047](../../../docs/adr/0047-ein-server-minimap-fuer-agenten-api-und-interaktionen.md)).

**Type:** task

**Blocked by:** 28

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Die E2E-Journeys `jobs/02-sehen-wo-ich-gebraucht-werde/eigene-komponente-beantworten.e2e.mjs` und `jobs/03-mit-einer-session-arbeiten/interaktiv-darstellen.e2e.mjs` mit ihren `job.md` laufen über `minimap`; Ersatzkonto `tests/e2e/build/mail-provider.ts` (`MINIMAP_E2E_INTERACTIONS`), `tests/support/interactions-mcp-entry.ts`, `tests/fakes/mcp-agent.ts` und `tests/fakes/codex-app-server.ts` nennen den neuen Server und die neuen Namen.
  - Prüfung: standard · Journeys grün in der CI des Pull Requests · manual
  - Beleg: CI-Lauf 51661902136 auf `7d9c972b4`: E2E 1/2 124 bestanden, 2/2 130 bestanden, darin beide Journeys und `dev-browser-fassung`. `tests/support/interactions-mcp-entry.ts` fiel mit 28 weg.
- [x] Unit-Tests der Interaktionen über den einen Server: `tests/unit/main/ipc/plugins/interactions/parts.{two-sessions,codex.platform}.test.ts`, `tests/unit/main/sessions/new-session.server-files.test.ts`, `tests/unit/main/adapters/claude-native/{session-server,interactions-support}.test.ts`, `tests/unit/main/adapters/codex/{thread-server,served-operations,runtime,process}.test.ts`, `tests/unit/main/app/mcp-server-mode.platform.test.ts`; Tests unter `tests/unit/main/interaction-mcp/` und `tests/unit/main/adapters/interactions-mcp/` umgezogen oder mit dem Code entfernt; `tests/lint/core-glieder-erlaubt.ts` nachgeführt.
  - Prüfung: standard · Kein Test nennt `minimap-interactions` außer Migrationstests · manual
  - Beleg: `grep -rn minimap-interactions tests`: übrig sind der Umzug (`session-server-files.test.ts`, `update.test.ts`), die Abweisung des früheren Servers (`claude-native/session-server.test.ts`), der Name des Skills (Q49) und Namen von Temp-Ordnern. Die früheren Testordner zogen mit 26 bis 28 um. Drei Dateien, die hier zuerst standen, gibt es seit `fe370d79d` (27) nicht mehr; wohin ihre Fälle gingen, steht unten.
- [x] Doku nachgeführt: `docs/architecture.md` (Interaktionsseiten, Agenten-API), `docs/electron-testing.md` („Agent mit MCP-Werkzeugen“), `docs/ereignisse.md`, `docs/howto/neue-kern-erweiterung.md`, `GLOSSARY.md`, `.scratch/agent-driven-interactions/specs/mcp/README.md` mit `quick.mjs`, Dokumentation hinter `get_docs` und Skill.
  - Prüfung: review · Inhalt mit dem Code vergleichen · manual
  - Beleg: `docs/architecture.md`, `docs/electron-testing.md`, `docs/ereignisse.md`, `docs/breaking-changes.md`, `GLOSSARY.md`, `specs/mcp/README.md` und `quick.mjs` (geprüft von `quick-all.test.ts`), `src/shared/interactions/docs/topics.ts`. `docs/howto/neue-kern-erweiterung.md` nennt den Server `minimap` seit 24.
- [x] Nachtrag in ADR 0034 (Folgen: `claudeSafeMode` nimmt `minimap` nicht mehr weg; Interaktionen gehen im Server `minimap` auf); Status von ADR 0047 auf „Angenommen“ mit Datum; Q22, Q90 und Q96 in `.scratch/agent-driven-interactions/specs/entscheidungen.md` verweisen auf ADR 0047.
  - Prüfung: review · Inhalt mit ADR 0047 vergleichen · manual
  - Beleg: Nachtrag in ADR 0034; ADR 0047 „Angenommen am 24. Dezember 2026“ mit zwei Nachträgen (Codex im Terminal, Ende des Tokens); Verweise bei Q22, Q87, Q90, Q96 und Q98.

## Comments

2026-12-24 (Umsetzung, Claude): Gebaut, dazu die Lücke bei Codex im Terminal und sechs Befunde der unabhängigen Review von `e47464129`.

- **Codex im Terminal hat jetzt ein Token mit Lauf** (Entscheidung des Nutzers vom 24. Dezember: kein Unterschied zwischen Anbietern). Bisher hatte es gar keins. Minimap vergibt die Session-ID vor dem Start, das Token ist sofort gebunden, steht nur in der Umgebung der PTY und endet mit ihr. Antworten holt der Agent selbst (`interactions_wait`, `interactions_responses`), wie bei `claude --bg`.
- **`offeredBy` nein bei Codex:** Das betrifft nur die Fähigkeit `interactions` in der Oberfläche. Ein Aufruf gelingt, wenn die Interaktionen für den Ordner an sind, sonst antwortet er sofort `extension-off`, außerhalb des Ordners `outside-scope`, nach dem Ende `access-revoked`. Nichts hängt: Ein Warten endet nach `waitMs`, höchstens 30 s (`operations.test.ts`).
- **Gemini im Terminal (nicht gebaut):** `agy` kennt keine Konfiguration je Start wie `-c`; der Server müsste in eine Datei des Projekts oder des Nutzers. Dazu bräuchte `RunProvider` den Anbieter, und die gefundene Unterhaltung müsste das Token nachträglich binden (`bind`). Heute hat die Session ein Token ohne Lauf: Die CLI `minimap` geht, `interactions.*` antwortet `no-access`.
- **Review:** Token und Datei einer beendeten Session aus `claude --bg` enden (`end`); der Schalter `mcpServerMinimap` leert die Liste und bricht Wartende ab; Einträge beider Dateien zählen nach einem Downgrade; ein gescheitertes Schreiben beim Wecken lässt das vorige Token gelten; Wecken derselben Session läuft nacheinander; Ordner hinter einem Verweis gehören zur Umgebung eines offenen Fensters.
- **Grenze:** Ein nur zuletzt geöffneter Ordner (ohne Fenster) wird weiter nach seinem Pfad verglichen, ohne Verweise aufzulösen: Er kann auf einem Laufwerk liegen, das gerade fehlt, und die Frage hielte die App an.

2026-12-25 (Nacharbeit zur Review von `256db9c39`, Claude): Kriterium 2 nannte drei Dateien, die mit `fe370d79d` (27) wegfielen. Ihre Fälle:

- **`claude-native/interactions.test.ts`:** Argumente ohne und mit Server, Steueranfrage `mcp_set_servers`, Prüfung beim `init` samt aller sieben Abweisungen, Zeile auf stdin, fremder Server und Wartezeit von 90 s oder 30 s stehen in `claude-native/session-server.test.ts`. Die Fähigkeit „Interaktionen“ steht in `claude-native/interactions-support.test.ts`. Das Token endet mit dem Prozess statt mit dem Lauf: `mcp-endpoint/session-tokens.test.ts`. **Ohne Nachfolger:** der Fall zu einer CLI ohne `--allowedTools` (das Flag braucht dieser Weg nicht mehr) und der zum Abbruch eines Laufs, der seinen Grant entzog (den Grant je Lauf gibt es nicht mehr).
- **`claude-native/output-servers.test.ts`:** Zwei eigene Server im selben `init` gibt es nicht mehr. Doppelte und der frühere Server werden in `claude-native/session-server.test.ts` abgewiesen.
- **`codex/interactions.test.ts`:** Status im Thread und Fähigkeit stehen in `codex/thread-server.test.ts`, das `config` des Threads mit und ohne Server in `codex/runtime.test.ts`, das Ende des Tokens und der Abbruch in der Vorbereitung in `codex/process.test.ts`, geänderte Operationen in `codex/served-operations.test.ts`.
