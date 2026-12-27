---
stage: verify
---

# 11: Doku: Architektur und Rezept „neuer Anbieter“

**What to build:** `docs/architecture.md` nennt Katalog, Zusammensetzung, Port `AgentCli` und Startdienst als den einen Weg zu jeder Agenten-CLI; das Rezept `docs/howto/agent-provider.md` sagt, wie ein neuer Anbieter seine Aufrufwege in den Katalog trägt.

**Type:** task

**Blocked by:** 06, 07, 08

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Architektur: Zeilen unter „Schichten und Ordner“ und „Was wohin gehört“ für `src/shared/cli-calls/`, `src/main/cli-calls/`, `src/main/ports/agent-cli.ts`; `ClaudeProcess` ist nicht mehr genannt.
  - Prüfung: standard · Inhalt mit dem Code verglichen · manual
  - Beleg: commit · docs/architecture.md: Schichten und Ordner, Was wohin gehört, ohne ClaudeProcess · d4da74e67
- [ ] Rezept: Schritte für Katalog, Rollen der Einträge, Aufzeichnung unter `fixtures/cli-aufrufe/`, Text der Folge, Programmsuche; Schritt 2 des heutigen Rezepts verweist darauf.
  - Prüfung: review · Rezept an einem Fake-Anbieter durchgegangen · manual
- [x] Inventar `research/inventar.md` als Stand vor der Migration markiert; `docs/breaking-changes.md` nennt `cli-calls.json`.
  - Prüfung: standard · Inhalt verglichen · manual
  - Beleg: commit · research/inventar.md „Stand vor der Migration“, docs/breaking-changes.md nennt cli-calls.json · d4da74e67

## Comments
- 2026-12-22 (Umsetzung, Writer): `docs/architecture.md` nennt `src/shared/cli-calls/`, `src/main/cli-calls/`, `src/main/ports/agent-cli.ts` sowie die Adapter `platform/agent-cli.ts` und `agent-programs/` (Zeilen und Absatz unter „Was wohin gehört“); `ClaudeProcess` steht dort nicht, im Code ist es aber noch die Grundlage von `claudeAgentCli` (`src/main/adapters/platform/agent-cli.ts`). Das Rezept `docs/howto/agent-provider.md` hat den Abschnitt „Aufrufwege in den Katalog tragen“ (Katalog, Rollen, Text, Programmsuche, Probe `--help`, Adapter, Aufzeichnung unter `fixtures/cli-aufrufe/`), Schritt 2 verweist darauf. Das Inventar ist als Stand vor der Migration markiert, `docs/breaking-changes.md` nennt `cli-calls.json` (Einträge von 07 und 08 und neu die Zeile unter „Formate auf der Platte“). Abweichungen von der Spec, die das Rezept beschreibt, wie der Code es tut: kein `AgentCli.locate` (Suche in `AgentPrograms` und `createProgramLookup`), kein `program` im `CallPlan`, Codex startet seinen Prozess selbst über `composeCall`, kein Text der Folge je Eintrag (nur `cliCalls.loosens` für Profile). Rezept nicht an einem Fake-Anbieter durchgegangen, sondern gegen `antigravity.ts` und die Closed-Union-Stellen im Code geprüft.
- 2026-12-23 (Übergabe zur Prüfung): gebaut in d4da74e67; später 0b6f906e5, 5771b3ad4, 1f8e288d3 im Rezept. CI grün auf 7d8ee0892 (Lauf 51204486755). Bekannte Flakes: Windows-Paket-Rauchtest (App nach 15 s nicht beendet) und macOS vitest 15-min-Zeitlimit, beide im Wiederholungslauf grün. Abgehakt 2 von 3; Spalte auf Prüfung (`verify`) gesetzt, Status unverändert.
  - Offen: Kriterium 2: Rezept `docs/howto/agent-provider.md` steht, der Durchgang mit einem Ersatz-Anbieter fehlt; Schritt 3 ist seit Q48 veraltet (sagt, ein Richtlinieneintrag habe keine Folge, heute `cliCalls.view.consequences`).
  - Von Hand prüfen: Rezept mit einem Ersatz-Anbieter durchgehen und Schritt 3 für Q48 nachziehen.
- 2026-12-23 (Nutzerentscheidung, Orchestrator): Schritt 3 von `docs/howto/agent-provider.md` für Q48 nachgezogen und gegen den Code geprüft: die Folge steht als kurzes Wort; bei Richtlinieneinträgen über `LOOSENING`/`looseningOf` (`src/renderer/src/settings/call-view.ts`) und `cliCalls.view.consequences`, bei Profilen über `profileLoosening` und `cliCalls.loosens`; Wortregel in `consequence-words.test.ts`. Kriterium 2 bleibt offen: der Durchgang des Rezepts mit einem Ersatz-Anbieter fehlt weiter (Handprüfung); das Ticket bleibt in der Prüfspalte.
