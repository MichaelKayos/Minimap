---
stage: verify
---

# 23: M6 · Änderungen aus dem Chat zu GitHub bringen

**What to build:** Aus der Änderungsansicht heraus die Arbeit prüfen, gezielt committen und einen Pull Request begleiten.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Branch, Arbeitsordner, Vergleichsbasis und vorgemerkte Dateien anzeigen. Committext vorschlagen, bearbeiten und nur explizit bestätigte Indexstände committen.
- [x] Push und Pull Request getrennt bestätigen, Ziel und Basis zeigen, keine erzwungenen Aktualisierungen. Bei fehlendem GitHub-Zugang verständlich abbrechen.
- [x] Status der CI und Rückmeldungen zum Pull Request abrufen und ausgewählte Hinweise zur Korrektur in den Chat übernehmen. Keine automatische Übermittlung.

## Comments

Git-Befehle wurden in temporären Repositories geprüft. Die GitHub-CLI wurde für die automatisierten Tests ersetzt. Unterstützt sind ein lokaler Branch mit Commit und ein eindeutiges GitHub-Ziel. Erforderliche Hooks und Signaturen bleiben im Terminal. Keine echten Pushs oder Pull Requests durch die neue Oberfläche. Siehe ADR 0021.

Der erste Lauf von `npm run check` hielt bei ESLint an. Die Attrappe für das Beenden einer Session wurde in eine eigene Datei ausgelagert.

```text
tests/unit/main/ipc/routes/git.test.ts
492:1  error  File has too many lines (467). Maximum allowed is 450  max-lines
```

Im zweiten Lauf bestanden 10.214 Tests. Der Abbruchtest suchte den Knopf über eine inzwischen ersetzte CSS-Klasse. Die Abfrage wurde korrigiert und der Test einzeln erfolgreich wiederholt.

```text
FAIL |dom| tests/unit/renderer/src/components/dialogs/NativeNewWorktree.test.ts > übernimmt nach Abbruch auch eine verspätete Erfolgsmeldung nicht
Error: Unable to get .buttons button within: <section … class="new-tree">…
```

Der dritte Lauf endete im Windows-Testprozess nach 355 bestandenen Testdateien ohne gemeldeten Assertionsfehler. Wiederholung mit `MINIMAP_TEST_WORKERS=3`.

```text
vitest run --passWithNoTests --coverage
Exit code -1073740940 (0xC0000374)
```

Der Lauf mit drei Workern bestand alle 10.215 ausgeführten Tests sowie Build und Budget. Zwei Funktionen überschritten die Qualitätsschwelle. Die Wahl des Testanbieters und die Prüfung der Registrierung wurden getrennt. Der anschließende Komplexitätstest war grün.

```text
> fallow health
  tests/web/native-chat.ts:92 showNativeChat
  src/main/ipc/routes/all.ts:169 <arrow>
2 Funktionen über einer Schwelle, Deckel 0
```

13. Dezember 2026 · Abschließender Gesamtlauf unter Windows x64 erfolgreich. `npm run check` mit drei Workern, 10.215 bestandene und 40 übersprungene Tests, Build, Einstiegsbudget und Qualitätsprüfung bestanden. `npm run quality:change -- --base ce47649ba` ohne Befund in 121 geänderten Dateien. 66 Chat-Browserfälle in Chromium und WebKit, darunter die neuen Abläufe mit Testtransport. Drei zusätzliche Laufzeitproben der installierten CLIs mit lokalen Modellantworten bestanden. Keine echte Veröffentlichung aus dem Chat oder erneute Abnahme im signierten Paket. Zur Prüfung im Board.
