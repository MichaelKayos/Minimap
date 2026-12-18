---
stage: verify
---

# 18: Stash manuell anwenden und entfernen oder löschen

**What to build:** Pop, Drop und Rückkehrangebot nach Branchwechsel wieder anbieten. Die Ausnahme D28 gilt ausschließlich für manuelle Aufträge.

**Type:** task

**Blocked by:** 12, 13

**Status:** resolved

## Abnahmekriterien

- [x] Apply behält den Stash. Pop wendet per Objekt-ID an und entfernt den gewählten Eintrag nur bei Erfolg. Die Rückkehr zu einem Branch bietet Pop an.
- [x] Drop erfordert eine Bestätigung. Vor der Entfernung stimmen Repository, Liste, Position und Objekt noch überein. Alte Anfragen ohne Nachweis bleiben wirkungslos.
- [x] Bei Konflikt bleibt der Eintrag erhalten. Nach erfolgreicher Anwendung und geänderter Liste erfolgt keine zweite Anwendung. Die Oberfläche zeigt den Teilerfolg.

## Comments

15.12.2026 · Welle 3. [Gegenproben und Grenzen](../specs/welle-3.md).

Der erste Gesamtlauf von `npm run check` scheiterte in `npm test` an der Zeitgrenze der Shell-Reichweitenprüfung. Im separaten Nachlauf bestand sie in 4077 ms. Keine Änderung an der Zeitgrenze oder der Prüfung.

```text
FAIL |lint| tests/lint/reichweite-der-shells.test.ts:22:1
TestTimeoutError: Test timed out in 5000ms.
Tests  1 failed | 13400 passed | 40 skipped (13441)
```

Der vorgezogene Lauf `npm run quality:change -- --base 320bd0a02` meldete vor der aktuellen Abdeckung zusätzlich zur Schätzung drei Überschreitungen. Die Prüfung einzelner Pfade und der Branch-Spitze sowie die Freigabe des Dialogs wurden aufgeteilt.

```text
complexity: 14 findings · 45 changed files
13 CRAP findings use estimated coverage
panel-discard.ts discardFiles 16 ! cognitive
branches.ts remoteBranchesOf 16 ! cognitive
GitDiscardDialog.vue <template> 16 ! cognitive
```

Der zweite Gesamtlauf von `npm run check` bestand die Prüfung der Shell-Leser in 2490 ms. Der Lauf scheiterte beim Einlesen aller Tracker-Dateien in `npm test` an der Zeitgrenze. Derselbe Test hatte im ersten Lauf 2582 ms benötigt. Nachlauf mit zwei Workern.

```text
FAIL |node| tests/unit/main/workflow/workflow.test.ts > Einlesen > liest alle Tracker-Dateien dieses Repos ohne Fehler
TestTimeoutError: Test timed out in 5000ms.
Tests  1 failed | 13400 passed | 40 skipped (13441)
```

Der dritte Gesamtlauf von `npm run check` bestand beide Verzeichnisprüfungen. Ein Vitest-Worker startete nicht rechtzeitig. Im separaten Nachlauf bestanden alle drei Fälle. Die Prüfung mit gemessener Abdeckung zeigte noch eine Überschreitung. Die Sicherung und das Wiederherstellen laufen nun in zwei getrennten Schleifen.

```text
Error: [vitest-pool]: Failed to start threads worker for test files tests/unit/renderer/src/components/frame/EnvironmentView.git-bar.test.ts.
Caused by: Error: [vitest-pool-runner]: Timeout waiting for worker to respond
Tests 13398 passed | 40 skipped (13438)
npm run quality:change -- --base 320bd0a02
panel-discard.ts:81 discardFiles 16 ! cognitive
```

Vierter Gesamtlauf mit drei Workern und anschließendes `npm run quality:change -- --base 320bd0a02` bestanden. 13.401 Tests bestanden und 40 übersprungen. Browser, Electron und Live-Prüfung siehe [Prüfprotokoll](../specs/welle-3.md). Zur Abnahme, offen.

15.12.2026 · Nach gemeinsamer Abnahme ausdrücklich geschlossen. [Prüfung der Welle 3](../specs/welle-3.md), Stand `509d65e04`. D28 gilt ausschließlich für manuelle Aktionen.
