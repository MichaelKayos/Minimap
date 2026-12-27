---
stage: verify
---

# 52: Ein vorbereiteter Aufruf für jeden Start

**What to build:** Der Startdienst bereitet jeden Aufruf vor: Abweichungen, Vorlagenvariablen, Prüfung gegen die Hilfe, Zusammensetzen, Umgebung. Adapter starten nur noch den fertigen Plan.

**Type:** task

**Blocked by:** 45, 46, 48, 49

**Status:** ready-for-agent

Aus der Architekturprüfung vom 2026-12-23 (Befund durch Lesen, vor der Änderung ein roter Test).

## Einstiegspunkte (Stand 2c058952d)

- `src/main/cli-calls/index.ts:80-147`, `src/main/adapters/codex/call.ts:73-88`, `gemini-provider/interactive.ts:39-50,150-185`, `gemini-provider/turns.ts:209-214`, `gemini-provider/cli.ts:108-146`, `quota/index.ts:32-61`, `quota/codex.ts:22-42`, `agent-programs/index.ts:83-125`.
- `src/main/sessions/start-context.ts:39-42`: zweite Liste der Wege mit Git-Angaben.
- Umgebung: Claude nimmt die der Login-Shell (`platform/unix.ts`), `agy` die von Electron. Vorrang: `terminal/start-terminal.ts:75` gegen `gemini-provider/interactive.ts:182`.

## Abnahmekriterien

- [x] Außerhalb von Startdienst und Vorschau ruft kein Code in `src/main` `composeCall` auf.
  - Beleg: test · tests/lint/ein-startdienst.test.ts · 8937986f4
  - Prüfung: standard · Suche im Code, Lint-Regel oder Test · manual
- [x] Die Aufzeichnungen unter `fixtures/cli-aufrufe` bleiben ohne Änderung gültig.
  - Beleg: befehl · git diff 2c058952d -- fixtures/cli-aufrufe leer; Tests der Aufzeichnungen grün · 8937986f4
  - Prüfung: standard · bestehende Tests · manual
- [x] Jeder Anbieter startet mit derselben Grundumgebung der Plattform; auf macOS sieht auch `agy` den `PATH` der Login-Shell. Die Liste erlaubter Variablen von Claude bleibt.
  - Beleg: test · prepare.test.ts, platform/darwin.test.ts (Login-Shell als Attrappe) · 8937986f4
  - Prüfung: standard · Unit-Test je Anbieter · manual
- [x] Vorrang an einer Stelle, für jeden Anbieter gleich: Plattform, dann Worktree, dann Zusatzvariablen des Nutzers.
  - Beleg: test · prepare.test.ts, windows-environment.platform.test.ts · 8937986f4
  - Prüfung: standard · Unit-Test für Claude und `agy` im Terminal · manual
- [x] `docs/howto/agent-provider.md` und `docs/architecture.md` beschreiben den Weg.
  - Beleg: commit · docs/howto/agent-provider.md, docs/architecture.md · 8937986f4
  - Prüfung: standard · Inhalt mit dem Code verglichen · manual

## Comments

- 2026-12-23 (Übergabe zur Prüfung): gebaut in 3e9913360, 14f628827, 5611afa53, 749079c3a, af9b875a4, 9ca70311b, ee8cb17af. Prüfung auf 8937986f4: CI grün (Lauf 51422134875); lokal `npm run check:push` und `npm run quality:change -- --base 0a9df5e24` grün, Lint-Regeln 1160 bestanden. E2E nur in der CI (Linux, betroffene Specs), nicht lokal. Abgehakt 5 von 5; Spalte auf Prüfung (`verify`) gesetzt, Status unverändert.
  - Geändertes Verhalten: Zusatzvariablen des Nutzers gehen im Terminal von Claude jetzt vor denen des Worktrees; danach kommen nur noch die Protokollvariablen. Unter Windows gilt ein Variablenname ohne Rücksicht auf Groß- und Kleinschreibung. Das Terminal von Codex nutzt unter Windows dieselbe Grundumgebung wie Claude (ohne `NO_COLOR` und `FORCE_COLOR`, mit `FORCE_HYPERLINK`); die sichtbare Wirkung ist nicht geprüft. Ist `claude` ein Alias der Login-Shell, kann deren Startdatei eine Zusatzvariable überschreiben (ADR 0007, nicht nachgestellt).
