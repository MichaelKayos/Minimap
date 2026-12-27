---
stage: verify
---

# 04: Die Wege von Codex über den Startdienst

**What to build:** `codex.chat` (App Server), `probe`, `terminal` und `quota` stehen im Katalog, mit den `-c`-Schlüsseln als `config`-Einträgen und `approvalPolicy`/`sandbox`/`sandboxPolicy` als `rpc` (nur lesend, Q7), und starten über den Startdienst wie heute; dazu eine neue Probe `--help` (Q9).

**Type:** task

**Blocked by:** 02

**Status:** ready-for-agent

## Abnahmekriterien

- [x] `adapters/codex/process.ts`, `protocol.ts`, `terminal.ts` und `quota/codex.ts` bauen keine Argumente und keine Umgebung mehr selbst.
  - Prüfung: review · Keine eigene Argumentliste mehr in diesen Dateien · manual
  - Beleg: commit · Suche: process, protocol, terminal, quota/codex setzen nur über codexCall und launchEnvironment zusammen · 0e330e204
- [x] Aufrufe genau wie heute, auch `CODEX_HOME`, `ACCESS_TOKEN` (gekürzt in der Vorschau, beide feste `env`-Einträge) und das Erben der ganzen Umgebung im Kontingent: Aufzeichnung unter `fixtures/cli-aufrufe/`, `codex/{process,access}.test.ts` ohne Änderung der Erwartung grün. Die neue Probe ist Ergänzung, nicht Teil der Aufzeichnung.
  - Prüfung: standard · Vergleichstest je Weg · manual
  - Beleg: test · codex-recording.test.ts: Chat, Proben, Terminal, Kontingent byte-gleich; codex.test.ts CODEX_HOME/ACCESS_TOKEN fest und geheim · 7d8ee0892
- [x] Jeder `-c`-Schlüssel ist ein eigener Eintrag mit Rolle; `app-server --listen stdio://` ist `protocol`.
  - Prüfung: standard · Unit-Test des Katalogs · manual
  - Beleg: test · codex.test.ts: jeder -c-Schlüssel eigener Eintrag mit Rolle, app-server --listen stdio:// protocol · 7d8ee0892
- [x] `rpc`-Einträge sind lesend: `approvalPolicy` und `sandboxPolicy` folgen dem Chat-Profil wie in `codex/turn.ts:21-38`, `bind` (`runtime.ts:146`) wie heute; eine Abweichung darauf ergibt `flag-locked`. Die Vorschau zeigt sie je Profil.
  - Prüfung: standard · Test: Vorschau je Profil, Abweichung abgewiesen · manual
  - Beleg: test · codex.test.ts: RPC je Profil, Abweichung flag-locked; codex-thread.test.ts Vorschau je Profil · 7d8ee0892
- [x] Neue Probe `--help` für Codex, je Weg die Hilfe seines Unterbefehls (`codex app-server --help` für Chat und Kontingent, `codex --help` für das Terminal, Q14), Ergebnis je Programm und Version im Speicher; ein Zusatzargument, das dort fehlt, ergibt `flag-unknown` vor dem Start; `-c`-Schlüssel werden nicht über `--help` geprüft; ohne lesbare Hilfe gilt „nicht prüfbar“, kein `flag-unknown`.
  - Prüfung: standard · Tests mit Fake-Hilfe: bekanntes, unbekanntes Flag, keine Hilfe · manual
  - Beleg: test · codex/call.test.ts: bekanntes und unbekanntes Flag, keine Hilfe, je Unterbefehl, einmal je Programmstand · 7d8ee0892
- [x] Der Chat bleibt auf Windows x64 begrenzt; sonst `path-unsupported`.
  - Prüfung: standard · Test je System · manual
  - Beleg: test · codex.test.ts: Chat nur win32-x64, sonst path-unsupported · 7d8ee0892

## Comments

- 2026-12-21 (Umsetzung, Writer): Wege `codex.chat`, `codex.probe`, `codex.terminal`, `codex.quota` in `src/shared/cli-calls/codex.ts`; `-c`-Schlüssel als `config`, Thread- und Turn-Parameter als `rpc` (nur lesend, `codexTurnPolicy` und `CODEX_THREAD_POLICY` auch für `turn.ts` und `runtime.ts`), Chat nur `win32-x64` (`systems`). Die Adapter setzen über `codexCall` (`adapters/codex/call.ts`, mit der Probe `--help` je Unterbefehl, nur bei Zusatzargumenten) und `launchEnvironment` zusammen und starten selbst wie bisher; ein Port für langlebige Pipes und die Programmsuche folgen mit 07. Aufzeichnung `fixtures/cli-aufrufe/codex-*` vor der Migration, danach unverändert grün; `codex/{process,access,terminal}.test.ts` und `quota/codex.test.ts` ohne Änderung.
- 2026-12-22 (Interview, Orchestrator): Entscheidung Q32 in der Spec (kein Code): fest bleiben `model_provider`, die sechs Felder `model_providers.*` und `shell_environment_policy.exclude`; einstellbar sind die Wiederholungen, `windows.sandbox`, `unified_exec` und `shell_snapshot`.
- 2026-12-22 (Fixer, Review PR #315): `-c` auf eine Tabelle über oder einen Schlüssel unter einem festen ist `flag-locked` (`src/shared/cli-calls/extras.ts`); Proben (`--version`, Schema, `--help`) nehmen die Abweichungen von `codex.probe` (`adapters/codex/{call,process,protocol,terminal}.ts`).
- 2026-12-23 (Übergabe zur Prüfung): gebaut in fa833535f, 0e330e204, 48a7b47fb, 16d5e9985; dazu 8d6a60964, 4f64f68eb. CI grün auf 7d8ee0892 (Lauf 51204486755). Bekannte Flakes: Windows-Paket-Rauchtest (App nach 15 s nicht beendet) und macOS vitest 15-min-Zeitlimit, beide im Wiederholungslauf grün. Abgehakt 6 von 6; Spalte auf Prüfung (`verify`) gesetzt, Status unverändert.
  - Von Hand prüfen: echter Codex-Chat unter Windows x64 mit Zusatzargument (Hilfe, dann Start); Codex-Kontingent mit echter Anmeldung.
