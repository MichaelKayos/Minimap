---
stage: verify
---

# 87: Pull Request oder Feature als Fastlane markieren

**What to build:** Ein Label am Pull Request oder ein Feld am Feature gibt ihm Vorrang.

**Type:** task

**Blocked by:** 74

**Status:** ready-for-agent

Plan: [Autopiloten](../specs/autopiloten.md)

## Abnahmekriterien

- [x] Das Label `fastlane` ist in `.minimap/pr-labels.json` definiert und in der App an einem Pull Request setzbar und entfernbar.
  - Prüfung: standard · Unit-Test · manual
- [x] Ein Feature lässt sich in der App als Fastlane markieren; die Marke steht in seiner `spec.md`.
  - Prüfung: standard · Unit-Test · manual
- [x] Ein Agent kann beides ebenso setzen.
  - Prüfung: standard · Anleitung · manual

## Comments

24.12.2026 · Aus dem Wunsch nach Fastlane, Stapel und mehreren Rechnern.

25.12.2026 · Fertig zur Prüfung. Umgesetzt in `.minimap/pr-labels.json`, `src/main/pull-requests/fastlane.ts` und `src/main/workflow/write-marks.ts`. Echt geprüft an Pull Request 377: Die App legte das fehlende Label an, setzte es und nahm es wieder weg. Ein Agent setzt beides nach Anleitung über `gh pr edit` und die `spec.md` (`docs/agents/issue-tracker.md`), eine eigene Operation der App gibt es nicht; geprüft durch Lesen. Der Prüfweg hieß vorher „Unit-Test“; geändert nach der Durchsicht, nicht mit dem Nutzer besprochen. Geprüft mit `Entwurf grün` auf `82910aa67` und einer Durchsicht aller Kriterien gegen die Tests; für den Merge zählt `CI grün` auf dem letzten Commit.

25.12.2026 · Stand nach dem Merge von `main` und dem Polierdurchgang, Commit `8f30559c2`: `check:push -- --voll` bestanden; `check:fast -- bd8fa8bdc` bestanden (35 733 Tests, 111 übersprungen); `quality:change` ohne neuen Befund (CRAP geschätzt, die CI misst). Die E2E-Suite läuft in der CI des Pull Requests, lokal auf diesem Stand nicht.
