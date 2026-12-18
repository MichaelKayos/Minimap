---
stage: verify
---

# 25: M5–M7 · Claude Code und Codex gemeinsam abnehmen

**What to build:** Dieselben Arbeitsabläufe und Schutzgrenzen für beide Anbieter belegen und Unterschiede im Chat erklären.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Claude Code über die installierte CLI ohne eigenen Anmeldedialog verwenden. Fähigkeiten, Werkzeugausgabe und Modellwahl an belastbare Nachweise binden.
- [x] Planen, Rückfragen, Korrigieren, Datei- und Shell-Freigaben, Wiederaufnahme und Änderungen für beide Anbieter mit lokalen Testdaten prüfen.
- [x] Unterschiede bei direkter Steuerung, Skills und Erweiterungen transparent behandeln. Keine stillen Rechtewechsel und keine doppelten Schreiber.

## Comments

Beide installierten CLIs mit lokalen Modellantworten, temporären Testordnern und synthetischen Zugangsdaten geprüft. Claude Code erhielt eine ausgewählte Skill-Datei und ein Bild, stellte eine Rückfrage und führte genehmigte Änderungen und Befehle aus. Codex wurde inklusive Korrektur im laufenden Auftrag geprüft. Die native Claude-CLI meldet Werkzeugausgaben mit dem Ergebnis und bietet keine bestätigte Direktkorrektur. Keine neue Anmeldung, Abrechnung oder Live-Abnahme im Paket.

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
