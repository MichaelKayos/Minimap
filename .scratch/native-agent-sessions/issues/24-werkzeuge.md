---
stage: verify
---

# 24: M7 · Fähigkeiten, Projektanweisungen und Werkzeuge prüfen

**What to build:** Die verfügbaren Werkzeuge und Konfigurationsquellen von Codex und Claude Code in Minimap sichtbar und nutzbar machen.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Für beide Anbieter Werkzeuge, Skills, MCP-Server, Plugins, Anweisungen und Speicher mit Herkunft und Verfügbarkeit anzeigen. Konfiguration von tatsächlicher Laufzeitunterstützung unterscheiden.
- [x] Verfügbare Skills aus der Eingabe auswählen. Projektanweisungen und zulässige Erweiterungen gezielt nutzen und nicht verfügbare Funktionen mit Grund und passendem Übergang anbieten.
- [x] Keine Zugangsdaten, Umgebungswerte oder ungeprüften Aktionen übernehmen. CLI-Anmeldung, Konfiguration und Einzelfreigaben erhalten.

## Comments

Die Ansicht trennt lokale Einstellungen von tatsächlich verfügbaren Funktionen. Skills aus Claude-Projekten werden als Text übernommen. Vor dem Senden wird der ausgewählte Stand auch nach einem erneuten Einlesen geprüft. Server und Plugins werden im nativen Chat nicht automatisch geladen. Für zusätzliche Funktionen gibt es einen getrennten Start in der Original-CLI.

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
