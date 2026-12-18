---
stage: verify
---

# 19: Remote-Branch mit geschütztem Standardbranch löschen

**What to build:** Das bestätigte Ziel auf origin löschen, wenn der Standardbranch bis zum Abschluss geschützt werden kann.

**Type:** task

**Blocked by:** 15, 16

**Status:** claimed

## Abnahmekriterien

- [x] Bei einem unterstützten Remote verschwindet nur der gewählte Nebenbranch. Der lokale Branch bleibt. Der Dialog nennt die Wirkung auf das Tracking.
- [x] Standardbranch, geänderte Spitze, anderer Push-Endpunkt, unbestätigte oder alte Anfragen und eine fehlende Sperre verhindern die Löschung.
- [x] Ein Wechsel des Standardbranches während der Übertragung ist mit echtem Git geprüft. Für nicht unterstützte Ziele erläutert die Zeile den Grund.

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

Vierter Gesamtlauf mit drei Workern und anschließendes `npm run quality:change -- --base 320bd0a02` bestanden. 13.401 Tests bestanden und 40 übersprungen. Browser, Electron und Live-Prüfung siehe [Prüfprotokoll](../specs/welle-3.md). Zur Abnahme, offen. Nur für direkt erreichbare, prüfbare lokale Bare-Remotes. Die Abweichung für gehostete Remotes erfordert eine Produktentscheidung.

15.12.2026 · D33–D36 · Sperrprüfung und Browseraktion sind umgesetzt und liegen zur Abnahme vor. Keine direkte Löschung auf gehosteten Remotes.

Weitere Prüfläufe von Welle 4, siehe [Abnahmebericht](../specs/welle-4.md). Der erste Gesamtlauf während des Umbaus der rechten Leiste wurde nach dem Fehler des alten Breitentests beendet. Der nächste scheiterte am Umfang der Studio-Testdatei. Der Andockfall steht jetzt beim Git-Bereich. Ein weiterer Lauf zeigte den fehlgeschlagenen Einzel-Push bei einer fremden Lösch-Refspec. Während des Laufs wurde der Einzelfall ergänzt. Nach Korrektur von Zielregel und Testadapter bestanden die beiden Dateien mit 20 Fällen. Im folgenden Gesamtlauf bestanden alle Tests, aber das Template des Umgebungsrahmens überschritt die Komplexitätsgrenze. Die Zuständigkeit liegt nun beim gemeinsamen rechten Bereich.

```text
npm run check → npm test
FAIL tests/unit/renderer/src/components/frame/SidebarResizer.test.ts
AssertionError: expected "vi.fn()" to be called 1 times, but got 0 times
npm run check → npm run lint
tests/unit/renderer/src/stores/studio-notes.test.ts 480:1
File has too many lines (454). Maximum allowed is 450  max-lines
npm run check → npm test
FAIL tests/unit/main/app/git-commit-protection.test.ts
AssertionError: expected { ok: false, reason: 'failed' } to deeply equal { ok: true }
FAIL tests/unit/shared/git/panel-policy.test.ts
AssertionError: expected undefined to deeply equal { remote: 'origin', target: 'main' }
Tests 2 failed | 13430 passed | 40 skipped (13472)
npm run check → npm run quality → fallow health
src/renderer/src/components/frame/EnvironmentView.vue:216 <template>
1 Funktionen über einer Schwelle, Deckel 0
```

Der vorgezogene Änderungsvergleich mit alter Abdeckung meldete für `panel-delete.ts` 21 cyclomatic und 19 cognitive, später für `git-commit.ts` 17 cognitive. Beide Funktionen wurden aufgeteilt. Abschluss auf `3fa55f658` mit `npm run check` und `npm run quality:change -- --base b937ce161` bestanden. Die Kriterien liegen zur Abnahme vor.
