# 42: Quellen der Suche als Beitrag der Bereiche

**What to build:** Die Suche ist Hülle: Jede Quelle meldet ihr Bereich über seine Erweiterung an.

**Type:** task

**Blocked by:** 39

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 4 · Entscheidungen 28, 58

**Anforderungen:** A4, A21

**Geteilte Dateien:** `composables/use-search-sources`, `use-environment-search-sources`, `src/renderer/src/search/sources/`.

## Abnahmekriterien

- [ ] Die 10 Dateien unter `search/sources/` liegen bei ihrem Bereich und sind über dessen Erweiterung angemeldet; `search/` importiert kein Fachmodul eines Bereichs mehr für eine Quelle (heute 14 Importe).
  - Prüfung: standard · Importe aus `search/sources/` in Bereiche: 0 · manual
- [ ] Die Suche findet dasselbe in derselben Reihenfolge wie vorher; ist eine Erweiterung aus, fehlt nur ihre Quelle.
  - Prüfung: standard · Bestehende Tests der Suche grün; ein Test mit abgeschalteter Erweiterung · test
- [ ] Gegenüber `main` ist keine `expect(`-Zeile und keine Eingabe eines Falls in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen.
  - Prüfung: standard · `git diff main -- tests` zeigt keine entfernte oder geänderte `expect(`-Zeile oder Eingabe · manual

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
