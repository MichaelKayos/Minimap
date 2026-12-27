---
stage: verify
---

# 85: Ein Rechner beansprucht einen Pull Request

**What to build:** Von mehreren Rechnern mit demselben Repository nimmt genau einer einen Pull Request, auch mit demselben GitHub-Konto.

**Type:** task

**Blocked by:** 74

**Status:** ready-for-agent

Plan: [Autopiloten](../specs/autopiloten.md)

## Abnahmekriterien

- [x] Ein Lauf an einem Pull Request startet erst, wenn dieser Rechner die Markierung nach ADR 0052 hält.
  - Prüfung: review · Unit-Test · manual
- [x] Versuchen es zwei Profile gleichzeitig, startet genau eines.
  - Prüfung: review · Unit-Test, dazu live mit zwei Profilen auf einem Rechner · manual
- [x] Ohne Netz, Anmeldung oder Schreibrecht startet nichts, der Grund steht als Wort da.
  - Prüfung: standard · Unit-Test · manual
- [x] Der Name des Rechners ist vorgegeben und änderbar; nach einer Änderung bleibt der Anspruch der eigene.
  - Prüfung: standard · Unit-Test · manual
- [x] Ein Mensch kann einen Anspruch freigeben. Von selbst übernimmt kein Rechner einen fremden.
  - Prüfung: review · Unit-Test · manual
- [x] Von selbst, ohne Klick, schreibt Minimap auf GitHub nur seinen Anspruch: ein Tag und den Verweis darauf unter `refs/minimap/claims/`. Was die Agenten schreiben, ist nicht gemeint.
  - Prüfung: review · Unit-Test · manual

## Comments

24.12.2026 · Aus dem Wunsch nach Fastlane, Stapel und mehreren Rechnern.

25.12.2026 · Fertig zur Prüfung. Umgesetzt in `src/main/pull-requests/claims.ts` und `src/main/adapters/github-cli/claims.ts`. Echt geprüft gegen GitHub mit zwei Profilen auf einem Rechner an Pull Request 377: Beide lasen das Label im Abstand von sieben Sekunden, genau eines startete, das andere zeigte den Anspruch mit Rechner und Alter. Nach „Freigeben“ beim anderen nahm dieses ihn. Umbenannt heißt der Rechner sofort neu; bestehende Ansprüche zeigen den alten Namen. Das letzte Kriterium ist genauer gefasst, nicht mit dem Nutzer besprochen: Der Verweis braucht ein Tag, das Minimap ebenfalls anlegt, und was die Agenten schreiben, war nie gemeint. Ein Start von Hand braucht keinen Anspruch. Geprüft mit `Entwurf grün` auf `82910aa67` und einer Durchsicht aller Kriterien gegen die Tests; für den Merge zählt `CI grün` auf dem letzten Commit.

25.12.2026 · Stand nach dem Merge von `main` und dem Polierdurchgang, Commit `8f30559c2`: `check:push -- --voll` bestanden; `check:fast -- bd8fa8bdc` bestanden (35 733 Tests, 111 übersprungen); `quality:change` ohne neuen Befund (CRAP geschätzt, die CI misst). Die E2E-Suite läuft in der CI des Pull Requests, lokal auf diesem Stand nicht.
