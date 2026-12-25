---
stage: verify
---

# 86: Gemeinsamer Stapel des Rechners

**What to build:** Was der Rechner beansprucht hat, steht in einem Stapel, den seine Autopiloten der Reihe nach abarbeiten.

**Type:** task

**Blocked by:** 85

**Status:** ready-for-agent

Plan: [Autopiloten](../specs/autopiloten.md)

## Abnahmekriterien

- [x] Beim Einschalten nimmt ein Autopilot auf Wunsch auch Pull Requests auf, die schon passen.
  - Prüfung: review · Unit-Test · manual
- [x] Der Abstand der Abfragen ist einstellbar, Vorgabe 5 Minuten.
  - Prüfung: standard · Unit-Test · manual
- [x] Die Reihenfolge ist Fastlane, Priorität, Alter, über alle Autopiloten des Rechners.
  - Prüfung: standard · Unit-Test · manual
- [x] Der Rechner beansprucht nur so viele Pull Requests, wie die Einstellung erlaubt; der Rest bleibt für andere frei.
  - Prüfung: review · Unit-Test · manual
- [x] Die Tagesgrenze ist je Autopilot einstellbar. Die Grenze je Pull Request bleibt.
  - Prüfung: standard · Unit-Test · manual

## Comments

24.12.2026 · Aus dem Wunsch nach Fastlane, Stapel und mehreren Rechnern.

25.12.2026 · Fertig zur Prüfung. Umgesetzt in `src/main/workflows/triggers/` und `src/shared/workflows/autopilots/stack.ts`. Eine nie gelesene Umgebung hält die übrigen höchstens zehn Minuten auf; warum eine wartet, steht dann nicht da. Die Fastlane geht über die Grenze der gleichzeitigen Pull Requests. Pull Requests ohne Datensatz zeigt der Stapel nur mit Nummer. Geprüft mit `Entwurf grün` auf `82910aa67` und einer Durchsicht aller Kriterien gegen die Tests; für den Merge zählt `CI grün` auf dem letzten Commit.

25.12.2026 · Stand nach dem Merge von `main` und dem Polierdurchgang, Commit `8f30559c2`: `check:push -- --voll` bestanden; `check:fast -- bd8fa8bdc` bestanden (35 733 Tests, 111 übersprungen); `quality:change` ohne neuen Befund (CRAP geschätzt, die CI misst). Die E2E-Suite läuft in der CI des Pull Requests, lokal auf diesem Stand nicht.
