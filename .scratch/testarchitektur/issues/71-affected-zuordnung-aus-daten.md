# 71: Zuordnung für `--affected` aus Daten erzeugen

**What to build:** Welche E2E-Dateien eine Änderung betrifft, folgt aus gemessenen Daten (welche Quelldateien jede Spec-Datei im E2E-Bau lädt), nicht nur aus der Tabelle in `scripts/lib/e2e-affected.mjs`.

**Type:** research

**Status:** ready-for-agent

Aus dem [Review der Testsuite](../../../docs/review/testsuite-review-2026-12-18.md), Befund 3. Die Tabelle kennt Studio (Job 17) nicht, jede Änderung unter `src/*/studio/` fährt die ganze Stufe. Mit testarchitektur/65 wird `--affected` zum Kern der CI.

## Abnahmekriterien

- [ ] Gemessen ist, ob V8-Coverage im E2E-Bau (Hauptprozess und Renderer) je Spec-Datei eine brauchbare Zuordnung ergibt: Laufzeitkosten, Größe, Stabilität über zwei Läufe.
  - Prüfung: review · Messwerte unter `## Comments` · manual
- [x] Ein Vorschlag, wie die Zuordnung entsteht (nachts, als Datei im Repository oder als Artefakt) und wie `--affected` sie liest, mit der Tabelle als Rückfall.
  - Prüfung: review · Vorschlag deckt neue Dateien ohne Daten ab · manual
- [x] Bis dahin nennt die Tabelle Studio (`src/main/studio/`, `src/renderer/src/studio/` → `jobs/17-`).
  - Prüfung: standard · Unit-Test von `affectedSpecs` · manual

## Comments

- 2026-12-18, Messung und Vorschlag (Welle 3, PR #108): Messmodus `MINIMAP_E2E_IMPACT=1` (`tests/e2e/build/impact.ts`, `tests/e2e/support/impact.mjs`, `scripts/measure/e2e-impact.mjs` mit `--isolated`, `--merge`, `--compare`; seit dem Gesamtreview immer Stufe `fake`). Kosten etwa 3,5 s je Spec; Stabilität: 88 von 89 Einträgen gleich in zwei Läufen; die Größe von `impact.json` ist nicht gemessen. Vorschlag (`docs/electron-testing.md`, „Gemessene Zuordnung“): nächtlich messen, als Datei im Repository; `affectedSpecs`/`ciSelection` lesen sie optional und fallen sonst auf die Tabelle zurück. Noch kein `impact.json` committet. Die Tabelle nennt Studio, Browser, Git-Leiste, Autopilot und Auslastung (`e2e-affected.test.ts`).
  - Befund: Der Trace (testarchitektur/73) scheint zu ändern, welcher Code läuft (769 statt 792 Dateien bei `session-suchen`); das Messskript schaltet ihn ab.
- 2026-12-18, abgehakt: Kriterien 2, 3 von 3. CI grün: Lauf 50280265155 auf 28b79e4b6 (Linux-Prüfungen und Linux-E2E im Entwurf). Die übrigen bleiben offen (siehe oben).
