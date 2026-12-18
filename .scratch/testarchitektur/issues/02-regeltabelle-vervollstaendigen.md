# 02: Tabelle „Richtung → Werkzeug“ vervollständigen

**What to build:** Jeder Lint-Test unter `tests/lint/` steht mit seiner Regel und seinem Werkzeug in der Tabelle „Richtung → Werkzeug“ in `docs/architecture.md`, und die Regel „E2E greift nur über den Treiber“ bekommt einen Lint-Test.

**Type:** task

**Status:** needs-triage

## Befund

- `docs/architecture.md:129-164`: Die Tabelle nennt 14 der 40 Lint-Tests nicht: `abhaengigkeiten-exakt`, `aliase-der-tests`, `anker-mit-rueckfall`, `csp-der-app`, `e2e-plattform`, `ein-weg-in-die-terminals`, `feste-inline-stile`, `offene-dialoge`, `pfade-im-buendel`, `provider-grenzen`, `reichweite-der-shells`, `ssr-tests-fallen-nur`, `umgebungsvariablen`, `v-html-abgesichert`. Sieben davon nennt keine Datei unter `docs/`.
- `docs/architecture.md:155`: Die Zeile „E2E-Tests greifen nur über den Treiber“ hat als Test „–“. Die Regel steht in `harnessRestriction` (`eslint.config.js:616-621`).
- Warum es stört: Die Tabelle ist der Einstieg für jede Session an Leitplanken (`docs/architecture.md:127`: „Jede Regel hat genau ein Werkzeug“). Fehlt eine Regel, wird sie doppelt gebaut oder beim Umbau übersehen.

## Abnahmekriterien

- [ ] Jede Datei `tests/lint/*.test.ts` steht in genau einer Zeile der Tabelle, mit Regel und Werkzeug.
  - Prüfung: standard · Abgleich der Dateiliste mit der Tabelle ergibt keine Lücke · manual
- [ ] Ein Lint-Test hält `harnessRestriction` fest: Ein E2E-Fall, der `evaluateMain` aus `harness.mjs` importiert, wird gemeldet; der Import über den Treiber nicht.
  - Prüfung: standard · Test ist rot, wenn die Zeile in `eslint.config.js` fehlt · manual
- [ ] Die Zeile in `docs/architecture.md:155` nennt den neuen Test statt „–“.
  - Prüfung: standard · Inhalt verglichen · manual

## Comments
