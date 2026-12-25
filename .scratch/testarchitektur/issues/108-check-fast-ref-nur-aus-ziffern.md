# 108: `check:fast` mit einem Ref nur aus Ziffern startet keine Tests

**What to build:** `npm run check:fast -- <ref>` endet grün, ohne einen Test zu starten, wenn das Commit-Kürzel nur aus Ziffern besteht.

**Type:** bug

**Status:** needs-triage

Vermutung, nicht geprüft: Der Wert wird unterwegs als Zahl statt als Text gelesen (Argumente des Skripts oder von Vitest). Ein grüner Lauf ohne Tests ist gefährlich, weil er als Beleg in Tickets steht. Zu prüfen ist auch, ob `CHECK_FAST_REF`, `quality:change -- --base` und `tests/e2e/run.mjs --affected` denselben Fehler haben.

## Was passiert

`npm run check:fast -- <ref>` endet grün, ohne einen Test zu starten, wenn das Commit-Kürzel nur aus Ziffern besteht.

## Was passieren sollte

Ein Kürzel nur aus Ziffern startet dieselben Tests wie der volle Hash. Ein Ref, den Git nicht kennt, beendet den Lauf mit einer Meldung und Exit ungleich 0.

## Schritte zum Nachstellen

1. Einen Commit suchen, dessen Kürzel nur aus Ziffern besteht (in PR 284: `846417940`).
2. `npm run check:fast -- 846417940` ausführen, während der Branch danach Code ändert.
3. Der Lauf endet mit „No changed files found“ und Exit 0; mit `8464179400ec4c0884bcc389dbd2c0758ed139dd` liefen rund 25000 Tests.

## Abnahmekriterien

- [ ] Ein Test stellt den Fehler für die Stelle nach, die den Ref liest und weitergibt, und besteht nach der Korrektur.
  - Prüfung: standard · Unit-Test, vor der Korrektur rot · manual
- [ ] Ein unbekannter Ref beendet den Lauf mit einer Meldung, die ihn nennt, und Exit ungleich 0.
  - Prüfung: standard · Unit-Test · manual
- [ ] Nennt Git zwischen Ref und `HEAD` geänderte Dateien, findet Vitest aber keine, sagt der Lauf das, statt still grün zu enden.
  - Prüfung: standard · Unit-Test · manual
- [ ] `npm run check:fast`, `npm run quality:change` und die CI des Pull Requests sind grün.
  - Prüfung: standard · grüner CI-Lauf des Commits unter `## Comments` · manual

## Comments

- 2026-12-25 · Gefunden beim Bau von PR 284 (Releases); der Lauf mit dem vollen Hash steht dort im Ticket.
