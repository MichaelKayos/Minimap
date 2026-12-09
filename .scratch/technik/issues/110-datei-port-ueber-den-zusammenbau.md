---
stage: verify
---
# 110: Datei-Port über den Zusammenbau einspritzen

**What to build:** 13 Module importieren das Objekt `environmentFiles` direkt aus `adapters/node-files/text-files`; kein Aufrufer nennt den Typ `EnvironmentFiles`, und `app/compose.ts` verdrahtet ihn nicht. Der Port wird im Zusammenbau erzeugt und übergeben.

**Type:** task

**Blocked by:** 109

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.1. Plan: [Fundament](../specs/fundament.md), Welle 2.

## Entwurf

- `AppParts` in `app/compose.ts` bekommt `files: EnvironmentFiles`; `host-parts.ts` liefert den Node-Adapter, der E2E-Einstieg denselben.
- Die Routen und Funktionen bekommen `files` als Abhängigkeit wie heute `platform` und `cli`.
- Lint: `src/main/adapters/node-files/**` ist nur aus `src/main/app/**` importierbar (Typen überall).
- Die Unit-Tests nutzen einen Fake im Speicher statt `vi.mock` auf den Adapter, wo das den Test kürzer macht.

## Abnahmekriterien

- [x] Kein Wert-Import aus `adapters/node-files` außerhalb von `src/main/app/` und dem Adapter selbst (Lint mit Test).
- [x] Ein Unit-Test einer Board-Route läuft gegen einen Fake des Ports ohne Dateisystem.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.1.
- 2026-12-09, umgesetzt (fund/technik-110). `npm run check` grün (`VITEST_MAX_WORKERS=1`, Linux), `npm run quality:change -- --base feature/fundament` Exit 0 ohne neuen Befund (nur eine Komplexitätswarnung im Test-Fake `tests/fakes/memory-files.ts`, Testdateien gaten nicht). Nicht auf Windows, macOS und nicht im E2E geprüft; der E2E-Einstieg `tests/e2e/main.ts` ist angepasst, aber nicht gelaufen.
- Abweichung vom Entwurf: Die Module bekommen `files` nicht als Parameter, sondern über `src/main/environment-files.ts` (`provideEnvironmentFiles` im Zusammenbau, `environmentFilesPort()` beim Aufruf), wie `system-host.ts` und `window-registry.ts`; das Durchreichen bis in jede Funktion bleibt technik/124 (provide/init-Setter). `AppParts` hat `files: EnvironmentFiles`, `host-parts.ts` und `tests/e2e/main.ts` liefern den Node-Adapter (`tests/e2e/main-real.ts` über `hostParts`).
- Der Lint steht schon seit codebase-quality/67 (Adapter nur als Typ außerhalb von `app/`, Test in `tests/lint/grenzen.test.ts`); neu ist, dass die 13 Einträge in `eslint-suppressions.json` entfallen (37 auf 24 Dateien, `templates.ts` behält einen anderen Verstoß); Deckel in `tests/lint/unterdrueckungen.test.ts` gesenkt.
- Tests: `tests/unit/main/setup-files.ts` (Setup des Projekts `node`) setzt vor jedem Test den Node-Adapter, damit die bestehenden Tests auf Platte unverändert laufen; er lädt ihn erst im Test, damit ein `vi.mock` auf `node:fs` der Testdatei gilt. Neuer Fake `tests/fakes/memory-files.ts` (nur Lesen, anderes wirft) und `tests/unit/main/workflow/read-memory.test.ts` lesen das Board ohne Dateisystem. Es ist ein Test von `readWorkflow`, nicht einer Route aus `ipc/routes/workflow.ts`: Deren Test ersetzt die ganze Fachschicht per `vi.mock`, ein Fake am Port hilft dort nicht.
