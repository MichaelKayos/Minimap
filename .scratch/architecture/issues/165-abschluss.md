---
stage: verify
---

# 165: Rohe Profilzugriffe aus dem Zusammenbau entfernen

**What to build:** Die Ausgangsliste leeren und verbleibende Infrastrukturzugriffe explizit abgrenzen.

**Type:** task

**Blocked by:** 148, 151, 155, 156, 158, 159, 160, 161, 162, 163, 164

**Status:** ready-for-agent

[Plan und gemeinsame Abnahme](../specs/persistenz.md) · [Zugriffe und Sonderfälle](../specs/persistenz-inventar.md)

## Abnahmekriterien

- [x] AppParts und IPC reichen kein allgemeines AppData an Fachmodule weiter. Nur die zugelassenen Adapter und deren Verdrahtung kennen die Profiltechnik.
- [x] Der Architekturtest blockiert Dateinamen, Direktimporte und Umgehungen. Alle festen und dynamischen Bestände sind im aktualisierten Inventar zugeordnet.
- [x] Architekturdokument und Rezept zeigen einen Adapterwechsel und den zugehörigen Vertragstest. Die gemeinsame Prüfung erfasst auch Testersatz und Abbau.

## Comments

Erster Prüflauf am 21. Dezember 2026 während des Umbaus. Der Gesamtlauf wurde nach dem Lint-Fehler beendet. Die neue Dateistruktur und die Korrekturen werden erneut geprüft.

```text
npm run check
ESLint: Error: ENOENT: no such file or directory, open 'src/main/sessions/automation-store.ts'
tests/unit/scripts/clickdummy/kit.test.ts (11 tests | 7 failed)
tests/unit/renderer/src/components/preview/FilePreview.test.ts (44 tests | 1 failed)
tests/unit/renderer/src/components/frame/EnvironmentView.worktree-diff.test.ts (14 tests | 1 failed)
tests/unit/renderer/src/components/sessions/NativePlan.test.ts (4 tests | 1 failed)
npm run quality:change
Unused type exports: src/main/ports/research-profile.ts Snapshot
Duplicate exports: src/main/ports/workflow-profile.ts workspaces
Boundary violations: tests/unit/main/settings/persistence.test.ts → src/main/app/lifecycle.ts
src/main/providers/preferences.ts executable cognitive 13 -> 17
```

Im zweiten Lauf waren alle vier Typprüfungen erfolgreich. Der Testlauf begann vor der Änderung am Speicherersatz. Beim Abbruch einer Änderung muss er den bisherigen Wert behalten. Nach der Korrektur bestanden alle drei Alias-Tests auch einzeln mit Coverage. Die IPC-Typen liegen jetzt in Profile. Die Zeilengrenze ist wieder eingehalten.

```text
npm run check
src/main/ipc/routes/all.ts 431:1 File has too many lines (406). Maximum allowed is 400 max-lines
tests/unit/main/app/direct-aliases.test.ts > veröffentlicht nach einem konkurrierenden Eintrag keine falsche Zuordnung
AssertionError: expected 'thread' to be 'eins'
Tests 1 failed | 15662 passed | 44 skipped
npm run quality:change
src/main/adapters/app-data/migration-source.ts readSources cognitive 16
npm run quality
Duplicate exports: src/main/ports/native-history.ts entry, src/main/ports/research-profile.ts interviews
```

Nach Trennung der Quelldekodierung und eindeutiger Benennung der beiden Schemata ist die projektweite Qualitätsprüfung mit gemessener Coverage grün. Die Hinweise zu drei Renderer-Store-Methoden sind Warnungen. Die geprüften Aufrufer liegen in use-picker-choice und use-preview-feed.

Der nächste Lauf auf dem unveränderten Quellstand bestand Abhängigkeiten, Format, alle Typprüfungen, Lint, Build und Größenbudget. Die Teststufe blieb rot. Keiner der betroffenen Tests gehört zur neuen Profilablage. Der Rechner meldete während des Laufs wiederholt 100 % CPU-Last.

```text
npm run check
EnvironmentView.keys.test.ts und EnvironmentView.ribbon.test.ts: HookTimeoutError: Hook timed out in 10000ms.
NativePlan.test.ts: HookTimeoutError: Hook timed out in 10000ms (tests/unit/setup-dom.ts:62).
git-panel-acceptance.test.ts (D31, D32), git-panel-native.test.ts (Force-Push-Dialog): TestTimeoutError: Test timed out in 90000ms.
branch-watch.test.ts > liest nach dem Beenden nichts mehr: AssertionError: expected 7 to be 5
Test Files 6 failed | 1620 passed (1626)
Tests 5 failed | 15630 passed | 72 skipped (15707)
```

Alle sechs betroffenen Dateien liefen anschließend unverändert mit einem Worker und unveränderten Zeitgrenzen durch (58 von 58 Tests). Die vier separat geprüften E2E-Fälle zu Anordnung, Neustart und Beenden bestanden ohne Zwangsende. Der isolierte Wiederholungslauf ersetzt die gemeinsame Abnahme nicht.

Abschließender Lauf am 21.12.2026 mit MINIMAP_TEST_WORKERS=1 bestanden. npm run check meldet 1.626 bestandene Dateien, 15.663 bestandene und 44 übersprungene Tests. npm run quality:change bestand ebenfalls. Die einzelnen Befunde und verbleibenden Grenzen sind in der [Prüfmatrix](../specs/persistenz-pruefung.md) erfasst.

21.12.2026 · Die Grenzprüfung, das aktualisierte Inventar, der Vergleich gegen die Merge-Basis und das Rezept sind geprüft. Zusätzliche Bestände anderer Zweige sind im ECS-Abgleich getrennt ausgewiesen.

Die separate E2E-Prüfung hat offene Befunde in der Zwischenablage und beim Beenden. Alle fünf fehlgeschlagenen Fälle der ersten Stufe lasen leeren Text. Die Wiederholung derselben fünf Dateien bestätigte den Befund. Die restlichen Stufen wurden einzeln nachgeholt.

```text
npm run test:e2e
Error: E2E (fake) fehlgeschlagen (157 Fälle bestanden, mindestens 131 erwartet, 5 fehlgeschlagen, Exit-Code 1).
Received: ""
[harness] Die App endete nicht binnen 15 s und wird hart beendet.
node tests/e2e/run.mjs --stage=real     32 passed
node tests/e2e/run.mjs --stage=sprache   2 passed
node tests/e2e/run.mjs --stage=englisch  1 passed
```

Siehe [testing/104](../../testing/issues/104-zwischenablage-windows.md) und [testing/105](../../testing/issues/105-e2e-ende-windows.md).

21.12.2026 · PR #300 erweitert die Abgrenzung auf alle 55 festen und neun dynamischen Bestände. Der zusätzliche Dateizugang ist entfernt. Die Prüfung umfasst die neuen Verträge unter tests/unit/main/adapters/app-data/profile.test.ts. Die erste Linux-Prüfung wies auf veraltete Testverdrahtung sowie eine zu lange Datei hin. Die Korrektur nutzt die fachlichen Ports auch im Testaufbau. 140 gezielte Tests bestanden.

Integration in PR #300 auf main dafd60385. 2ba175369 enthält den vollständigen Portumbau und bestand npm run quality:change. Die GitHub-Prüfung auf fb8905a6d bestand die drei Linux-Unit-Testgruppen, die beiden Windows-Testgruppen und ESLint. Der E2E-Befund zur Testattrappe und die offenen Grenzen stehen in [der Prüfmatrix](../specs/persistenz-pruefung.md).
