---
stage: verify
---
# 89: Ratsche für `max-lines`

**What to build:** Die Zahl der `max-lines`-Warnungen ist ein Deckel als Zahl: mehr lässt `npm run check` scheitern, weniger meldet, dass der Deckel sinken soll.

**Type:** task

**Blocked by:** [codebase-quality/90](90-workflow-katalog-teilen.md)

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 6.4, Größe S, Modell `sonnet`.

## Entwurf

Bezug: Entscheidung 6 im Gespräch nach Welle 5 (große Dateien über `max-lines` abbauen, keine eigenen Pakete); [codebase-quality/85](85-zeilen-je-datei.md); Vorbild `MAX_HEALTH_FINDINGS` (`scripts/quality/quality.mjs:39`, Urteil in `scripts/lib/health-ceiling.mjs`).

**Ausgangslage am 10. Dezember 2026:** `max-lines` meldete 32 Warnungen (15 unter `src/`, 17 unter `tests/`) bei den Grenzen von 400 und 450 Codezeilen. Der Deckel sollte den Stand nach dem Teilen der beiden Sprachkataloge in [codebase-quality/90](90-workflow-katalog-teilen.md) übernehmen.

**Was:**
- Eine Zahl als Deckel für die `max-lines`-Warnungen, im Muster von `MAX_HEALTH_FINDINGS`: mehr Warnungen beendet die Prüfung in `npm run check` mit Fehler und nennt die Dateien; weniger meldet „senken“ mit der neuen Zahl, ohne Fehler; gleich ist in Ordnung.
- Der Startwert ist die Zahl nach codebase-quality/90, gezählt und im Ticket belegt.
- Regel dazu (Entscheidung 6): Jede Änderung an einer Datei über der Grenze teilt sie mit. Sie steht im Kommentar am Deckel und in [codebase-quality/85](85-zeilen-je-datei.md).

## Abnahmekriterien

- [x] `npm run check` scheitert, wenn eine Warnung `max-lines` dazukommt (Probe im Ticket oder Test des Urteils wie `health-ceiling`), und meldet „senken“, wenn eine wegfällt.
- [x] Der Deckel steht auf der gezählten Zahl nach codebase-quality/90, mit Datum im Kommentar.

## Comments

- 2026-12-10, angelegt aus dem Gespräch nach Welle 5 (Plan Politur, Welle 6).
- 2026-12-10, umgesetzt (Paket 6.4, Branch pol/codebase-quality-89). Änderung: `scripts/lib/max-lines-ceiling.mjs` (`maxLinesFiles`, `judgeMaxLines`, reine Funktionen, mit `.d.mts`), `MAX_LONG_FILES = 30` in `scripts/quality/quality.mjs` (neuer Schritt `maxLinesCeiling` hinter dem Gesundheitsdeckel), Test `tests/unit/scripts/max-lines-ceiling.test.ts`. Gezählt wird ohne zweiten ESLint-Lauf (der kostet 65 s): `npm run lint` nutzt jetzt den Formatter `scripts/quality/lint-formatter.mjs`, der wie `stylish` druckt und die Dateien mit `max-lines`-Warnung nach `reports/eslint-max-lines.json` schreibt (`reports/` ist ignoriert); `npm run quality` liest sie. Fehlt der Bericht, wird nicht geprüft (Hinweis, Exit 0), wie bei fehlender Coverage; ein Lint nur einzelner Dateien überschreibt den Bericht mit seinem Teilstand. Nachgeführt: `docs/architecture.md`, `CLAUDE.md` (Zeile `check`), `.scratch/codebase-quality/spec.md`. Regel im Kommentar am Deckel.
  - Zahlen: Warnungen vor und nach: 30 (15 `src/`, 15 `tests/`); Deckel 30, gezählt mit `npm run lint` auf diesem Stand (nach 90; die Kataloge sind geteilt). Die Ticket-Schätzung 32 gilt vor dem Teilen.
  - Kriterium 1 (Scheitern bei mehr, „senken“ bei weniger): erfüllt im Test des Urteils (`over` Exit 1 mit Dateiliste, `lower` Exit 0 mit „auf N senken“, `ok`) und als Probe: ein erfundener Eintrag im Bericht ergab bei `npm run quality` die Dateiliste. Nicht geprüft: der Exit-Code der Probe (nur die Ausgabe gesehen), `npm run check` ganz (laut Regeln nicht gestartet).
  - Kriterium 2 (Deckel auf der gezählten Zahl mit Datum): erfüllt, 30 mit Datum im Kommentar; `npm run quality` meldet „30 Dateien über der Zeilengrenze, Deckel 30: in Ordnung.“
  - Geprüft: `npm run lint` (30 Warnungen, 0 Fehler, Dauer unverändert 65 s), `npm run typecheck`, der neue Test, `npm run quality` bis zum Deckel (Coverage fehlte, Gesundheitsdeckel nicht geprüft).
- 2026-12-10, Entscheidung des Menschen nach dem Review von Welle 6: Die Zeilengrenze wird als Fehler durchgesetzt, sobald es keine Warnungen mehr gibt; bis dahin ist sie ein Deckel, und eine Datei über der Grenze wächst nicht (wer sie ändert, teilt sie, wo es sich anbietet). Ebenso werden die Warnungen von fallow zu Fehlern, sobald ihre Befunde abgebaut sind. Die Urteile in `scripts/lib/max-lines-ceiling.mjs` und `health-ceiling.mjs` melden das bei 0; festgehalten in `docs/architecture.md` und `.scratch/codebase-quality/spec.md`.
- 2026-12-10, Abschluss Welle 6 (Koordinator): `npm run check` grün auf `a0e3dbe7` (6305 Tests bestanden, 3 erwartet gescheitert: die Windows-Lücken aus terminal/55, 19 übersprungen); `npm run test:e2e` grün auf `f4d0306e` (Stufe fake 143 bestanden, 7 übersprungen; Stufe real 3 bestanden, 1 übersprungen); `quality:change` gegen PR 20 ohne neuen Befund; Standards- und Spec-Review durch, Befunde behoben (`pol/review-6`); CI auf PR 20 grün (Stand `7d9a0ed8`, [Prüfungen](https://github.com/MichaelKayos/Minimap/actions/runs/48577649182), [Electron E2E](https://github.com/MichaelKayos/Minimap/actions/runs/48577648797), Windows und macOS). Kriterien 1 und 2 wie oben belegt. Der Deckel steht nach Welle 6 auf 27 (`MAX_LONG_FILES` 30 → 27, nach codebase-quality/92 und den Teilungen der Welle). Alle Kriterien abgehakt, in die Prüfspalte.
- 2026-12-12, umgesetzt nach der Entscheidung vom 10. Dezember: Keine Datei liegt mehr über der Grenze (Runden auf PR 20: d7e04a79, 181bdc37, 6fb2ff7a und das Teilen der Testdateien). `max-lines` ist in `eslint.config.js` ein Fehler; der Deckel `MAX_LONG_FILES`, `scripts/lib/max-lines-ceiling.mjs`, sein Test und der Formatter `scripts/quality/lint-formatter.mjs` sind entfallen, `npm run lint` ist wieder `oxlint && eslint .`. Zugleich blockieren Duplikate, und `MAX_HEALTH_FINDINGS` steht auf 0.
- 2026-12-12, Abgleich mit `origin/main` (`324d9e2c`): `b2cc80c2` und die oben dokumentierten Prüfläufe belegen die Ratsche während der Übergangsphase. Seit `fc09b990` meldet ESLint jede Überschreitung direkt als Fehler. Die angehakten Kriterien beziehen sich auf die Übergangsphase, die aktuelle Fehlerstufe auf [codebase-quality/85](85-zeilen-je-datei.md).
