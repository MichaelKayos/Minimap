---
stage: backlog
---
# 42: Probe „Entfernen“ für pull-requests grün

**What to build:** Die Probe „Entfernen“ ([22](22-probe-entfernen-automatisiert.md)) wird für die Kern-Erweiterung `pull-requests` grün: `npm run probe:remove -- pull-requests` endet ohne fremde Datei. Heute (main 5e353b026 und PR #75, 2026-12-22) brechen rund 58 fremde Dateien. Der größte Teil gehört der Erweiterung und fehlt nur in ihrer Liste in `scripts/quality/plugin-removal.json` (35 unter `src/renderer/src/components/pull-requests/`, dazu Stores und Tests). Echte Kopplungen des Kerns: `src/main/app/compose.ts` verlangt den Port `pullRequestGit` aus `pluginPorts`, `src/main/ipc/routes/all.ts` reicht `RouteDependencies` als `PrParts` weiter, und Komponenten unter `src/renderer/src/components/workflow/` lesen den Katalog `pullRequests`. Vorbild ist die Probe für `interactions` (PR #75, Commit 7905ea371): eigene Dateien listen, Kern ohne Port, Katalog und Komponenten der Erweiterung.

**Type:** task

**Blocked by:** —

**Status:** needs-triage

Plan: [22](22-probe-entfernen-automatisiert.md), `scripts/quality/plugin-removal.json`, `scripts/lib/plugin-removal-run.mjs`.

## Acceptance criteria

- [ ] `npm run probe:remove -- pull-requests` endet mit Exit-Code 0. Prüfweg: Befehl, Ausgabe im Kommentar; CI-Job „Probe Entfernen (pull-requests)“ grün.
- [ ] In der Liste stehen nur Dateien, die allein die Erweiterung oder andere gelistete Dateien importieren. Prüfweg: Importgraph im Kommentar.
- [ ] Verhalten unverändert. Prüfweg: Unit-Tests der geänderten Dateien und `npm run test:e2e:kern` grün.

## Comments
