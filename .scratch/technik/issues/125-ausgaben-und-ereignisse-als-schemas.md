# 125: Ausgaben und Ereignisse als Schemas; ADR 0002 neu fassen

**What to build:** Der Vertrag prüft Eingaben mit valibot; Ausgaben (58) und Ereignisse (43) sind nur Phantom-Typen. ADR 0002 begründet das damit, dass beide Seiten aus demselben Build kommen. Mit einem Backend in Rust gilt das nicht mehr, und die größere Hälfte des Vertrags ließe sich weder exportieren noch in Tests prüfen.

**Type:** task

**Blocked by:** 117

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.4. Plan: [Fundament](../specs/fundament.md), Welle 3.

## Entwurf

- `src/shared/contract/define.ts`: `request(channel, { in, out })` und `event(channel, value)` nehmen Schemas; die Typen kommen aus `v.InferOutput`. `type<T>()` entfällt am Ende.
- Geprüft wird nicht im Auslieferungsweg des Hauptprozesses (ADR 0002 bleibt darin gültig: Die Oberfläche vertraut dem Hauptprozess), sondern im Fake-Transport, in den Tests der Routen und im Entwicklungs-Build.
- Bereich für Bereich umstellen (`app`, `environments`, `sessions`, `newSession`, `terminal`, `explorer`, `preview`, `canvas`, `search`, `clipboard`, `go`, `git`, `workflow`, `setup`); je Bereich ein Commit.
- Ein Skript schreibt aus dem Vertrag ein Manifest als JSON Schema (`@valibot/to-json-schema` als devDependency, exakt gepinnt), nur als Prüfung, dass es geht; kein Codegen.
- `docs/adr/0002-…` bekommt einen Nachfolger: was geprüft wird, wo und warum. `v.strictObject` überall oder nirgends; im ADR entscheiden (heute nur `app.ts:11,35,87`).
- `v.instance(Uint8Array)` in `workflow.ts:84` bleibt bis `87`.

## Abnahmekriterien

- [ ] Kein `type<…>()` mehr in `src/shared/contract/`.
- [ ] Der Fake-Transport weist eine Ausgabe oder ein Ereignis ab, die nicht zum Schema passen (Test).
- [ ] Das Manifest entsteht für alle 131 Einträge.
- [ ] Der neue ADR ist geschrieben, ADR 0002 verweist darauf.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.4.
