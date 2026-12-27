# 59: Unit-Test „endet beim richtigen Stand …“ schwankt unter Last

**Früher:** `git/03`, davor `git-branch/03`

**What to build:** Der Unit-Test `watchGitBranch > endet beim richtigen Stand und meldet unterwegs nichts doppelt` in `src/main/git/branch-watch.test.ts` scheitert unter Last mit „expected 13 to be less than 10“: Der Wächter meldet beim schnellen Umschreiben von `HEAD` mehr Zwischenstände als der Test zulässt.

**Type:** bug

**Status:** needs-triage

## Was passiert

Der Unit-Test `watchGitBranch > endet beim richtigen Stand und meldet unterwegs nichts doppelt` in `src/main/git/branch-watch.test.ts` scheitert unter Last mit „expected 13 to be less than 10“: Der Wächter meldet beim schnellen Umschreiben von `HEAD` mehr Zwischenstände als der Test zulässt.

## Was passieren sollte

Der Test ist unabhängig von der Last der Maschine grün. Entweder sammelt der Wächter Zwischenstände zuverlässig, oder der Test prüft, was zählt (letzter Stand richtig, nichts doppelt), ohne eine zeitabhängige Höchstzahl.

## Schritte zum Nachstellen

1. Unter Windows 11 `npx vitest run src/main/git/branch-watch.test.ts` mehrmals ausführen, am besten während andere Tests laufen.
2. In etwa einem von vier Läufen scheitert der Fall an `branch-watch.test.ts:119`.

## Abnahmekriterien

- [ ] Ein Test stellt den Fehler nach und läuft nach der Behebung durch.
- [ ] Der Fall läuft unter Windows zehnmal hintereinander grün, einzeln und im Gesamtlauf von `npm test`.

## Comments

- Gesehen am 6. und 7. Dezember 2026 unter Windows 11, auf `main` (1 von 4 Einzelläufen) und auf `feature/ai-workflow-board`, im Gesamtlauf von `npm run check` öfter. Einmal scheiterte im selben Lauf auch „liest nach dem Beenden nichts mehr“. Der Test kam mit `integrationen/02` (`6ce0c37`).
