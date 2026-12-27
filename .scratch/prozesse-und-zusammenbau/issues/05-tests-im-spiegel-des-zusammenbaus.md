# 05: Fremde Tests aus `tests/unit/main/app/` in ihren Spiegel

**What to build:** Die Testdateien unter `tests/unit/main/app/`, die nichts aus `src/main/app/` prüfen, ziehen in den Spiegel des Moduls, das sie prüfen.

**Type:** task

**Status:** needs-triage

## Befund

- Unter `tests/unit/main/app/` prüfen elf Dateien andere Ordner:
  - `src/main/git/`: `git-checkout-root.test.ts`, `git-commit-protection.test.ts`, `git-discard-protection.test.ts`, `git-panel-acceptance.test.ts`, `git-panel-native.test.ts`, `git-panel-removal.test.ts`, `git-start-guard.test.ts`, `git-writer.test.ts`, `stash-identity.test.ts`, dazu die Hilfe `git-panel-fixture.ts`
  - `src/main/sessions/`: `codex-ownership.test.ts`
  - `src/main/ports/page.ts`: `page.test.ts`
- AGENTS.md verlangt Unit-Tests unter `tests/unit/` als Spiegel von `src/`. Wer die Tests zu `git` sucht, findet sie hier nicht, und `vitest --changed` ordnet sie dem falschen Ordner zu.
- Nachbar: Der Baustein `testarchitektur` beschreibt die Regel für den ganzen Baum; dieses Ticket räumt nur den Ordner des Zusammenbaus auf.

## Abnahmekriterien

- [ ] Jede genannte Datei liegt im Spiegel ihres Moduls (`tests/unit/main/git/`, `tests/unit/main/sessions/`, `tests/unit/main/ports/`); Importe und relative Pfade sind angepasst.
  - Prüfung: standard · `tests/unit/main/app/` enthält nur Tests zu `src/main/app/` · manual
- [ ] Alle verschobenen Tests laufen in demselben Vitest-Projekt wie vorher und sind grün.
  - Prüfung: standard · gleiche Zahl an Tests vor und nach dem Umzug · manual
- [ ] Kein neuer Befund in `npm run quality:change`, keine Änderung an `eslint-suppressions.json`.
  - Prüfung: standard · beide ohne neuen Befund · manual

## Comments
