---
stage: verify
---

# 99: Suite Entwurf und zwei Tore

**What to build:** Ein Push auf einen Entwurf fährt nur das erste Tor, den Build mit PTY, die betroffenen Unit-Tests und die betroffenen E2E; das Ergebnis heißt `Entwurf grün`.

**Type:** task

**Blocked by:** 96, infrastructure/31

**Status:** ready-for-agent

Plan: [Teststufen](../specs/teststufen.md) · Entscheidungen 6, 7, 9, 10

**Anforderungen:** A1, A6, A8

Wartet auf den Merge von PR 332 (dort liegt 96). Betrifft `checks.yml`, `schnellpruefung.yml`, `electron-e2e-plattform.yml`, `scripts/lib/ci-umfang.mjs` und `scripts/quality/e2e-auswahl.mjs`. `CI grün` steht als Bedingung für Entwürfe in `AGENTS.md`, `docs/agents/issue-tracker.md`, `docs/electron-testing.md`, `docs/wertstrom/gates.md` und mehreren Skills; `scripts/lib/nachtlauf.mjs` nimmt den Namen aus.

## Abnahmekriterien

- [x] Ein Entwurf startet weder Probe, Coverage, Node 26, Paket noch einen Job unter Windows oder macOS
  - Prüfung: standard · `tests/unit/scripts/ci-workflows.test.ts` · manual
  - Beleg: test · `tests/unit/scripts/ci-workflows-entwurf.test.ts`; Lauf 51397611944 · 599f21619
- [x] Unit-Tests im Entwurf sind die von der Änderung gegen die Basis betroffenen; bei Änderungen an Abhängigkeiten oder Testkonfiguration laufen alle
  - Prüfung: standard · Unit-Test der Auswahl · manual
  - Beleg: test · `tests/unit/scripts/draft-tests.test.ts` · 599f21619
- [x] Die E2E im Entwurf läuft in höchstens zwei Teilen, auch wenn die ganze Stufe gewählt ist
  - Prüfung: standard · `e2e-auswahl`-Test · manual
  - Beleg: test · `tests/unit/scripts/e2e-affected.test.ts`; Lauf 51397611944 fuhr die ganze Stufe in zwei Teilen · 599f21619
- [x] Das erste Tor prüft ESLint für geänderte Dateien
  - Prüfung: standard · Verstoß gegen `max-lines` macht das Tor rot · manual
  - Beleg: befehl · `node scripts/quality/eslint-geaendert.mjs origin/main` mit einer Datei von 405 Zeilen: Exit 1, `max-lines` (lokal); der Schritt lief in Lauf 51397611944 · 599f21619
- [x] Der Sammeljob heißt im Entwurf `Entwurf grün` und sonst `CI grün`; nach `ready_for_review` gilt am selben Commit kein `CI grün` aus dem Entwurf
  - Prüfung: critical · Probe an einem echten PR · manual
  - Beleg: ci · Probe-PR 345, Commit 87028822d: Entwurfslauf 51409083279 meldete nur `Entwurf grün`; `CI grün` kam erst aus Lauf 51410189544 nach `ready_for_review` · b4d3c692b
- [x] Drei Entwürfe kosten je Push höchstens 40 Runner-Minuten
  - Prüfung: standard · drei Lauf-IDs unter Comments · manual
  - Beleg: ci · Läufe 51403067883 (36 Minuten), 51409092354 (12), 51409083279 (6) · b4d3c692b
- [x] Regeln und Skills nennen, welches Tor wofür zählt
  - Prüfung: review · keine Stelle verlangt `CI grün` von einem Entwurf · manual
  - Beleg: review · `git grep "CI grün"` über Regeln, Skills und Doku · 599f21619

## Comments

**Umgesetzt (23.12.2026):**

- Auswahl der Unit-Tests: `scripts/lib/draft-tests.mjs`. `vitest --changed` folgt den Importen; für Dateien, die kein Modul sind, zählen die Tests, die sie beim Namen nennen. An den Diffs der offenen PRs 338 und 333 sind das 35 und 33 Testdateien zusätzlich.
- „Alle“ meint alle Projekte außer `lint`; die vier Regeltests aus `check:push` laufen immer. Die übrigen Regeltests und Tests, die Quelltext unter `src/` als Text lesen, laufen erst im bereiten PR.
- Lauf 51397611944 (dieser PR: alle Unit-Tests, ganze E2E-Stufe, also der teuerste Entwurf): grün mit dem Tor `Entwurf grün`, 35 Runner-Minuten, mit „Code-Dokumentation“ 37. Vorher 89 bis 98.
- Der längste E2E-Teil dauerte 440 s samt Einrichtung; der Schritt darf 12 Minuten.

**Offen:**

- Bricht jemand den Lauf eines bereiten PRs von Hand ab, ist `CI grün` übersprungen, und GitHub wertet das als bestanden. Das war schon so und zählt erst mit der Pflichtprüfung (107).

**Proben (23.12.2026):** Zwei Wegwerf-PRs (345 nur Doku, 346 eine Komponente), wieder geschlossen, Branches gelöscht. Minuten ohne „Code-Dokumentation“ (rund 2). Der dritte Entwurf ändert nur Doku; mit Code sind es zwei: 12 Minuten für eine Komponente, 36 für den teuersten Fall.
