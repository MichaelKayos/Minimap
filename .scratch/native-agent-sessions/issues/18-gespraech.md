---
stage: verify
---

# 18: M3 · Laufende Aufträge lenken und Nachrichten einreihen

**What to build:** Korrekturen und Folgeaufträge ohne Verlust des Entwurfs ermöglichen.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Unterstützte laufende Aufträge gezielt lenken. Bei fehlender Unterstützung bleiben Einreihen und Unterbrechen verfügbar.
- [x] Auch bei freigabepflichtiger Arbeit Nachrichten einreihen, bearbeiten, umordnen und entfernen. Freigaben bleiben an die einzelne Aktion gebunden.
- [x] Entwürfe und Warteschlangen je Session lokal wiederherstellen, fehlende Anhänge kennzeichnen und nach Neustart nichts automatisch senden.

## Comments

Die Textkorrektur für einen laufenden Auftrag wurde mit dem installierten Codex App Server und lokalem Modellersatz geprüft. Claude Code bietet Einreihen und Unterbrechen. Nach Neustart ist die Warteschlange pausiert, Anhänge müssen erneut gewählt werden.

Erster Gesamtlauf von `npm run check` bei der Typprüfung abgebrochen. Die Typangabe für den Git-Vergleich wurde ergänzt. Die Wiederholung der Typprüfung war erfolgreich.

```text
src/main/adapters/git-cli/native-index.ts(114,11): error TS7022: 'hash' implicitly has type 'any' because it does not have a type annotation and is referenced directly or indirectly in its own initializer.
```

Zweiter Gesamtlauf mit 9.380 bestandenen Tests und einer verletzten Namensregel. Die Nutzdaten heißen jetzt `NativeChangeSet`. Der einzelne Regeltest ist wieder grün.

```text
FAIL |lint| tests/lint/ergebnisformen.test.ts > Ergebnisformen > nennt die Abweichler vom Muster, die Liste schrumpft nur
AssertionError: Neuer Abweichler: dem Muster folgen. Umgebauter: aus OLD_FORMS streichen.: expected [ 'CanvasSaveResult', …(20) ] to deeply equal [ 'CanvasSaveResult', …(19) ]
+ "NativeChangesResult"
```

13. Dezember 2026 · Abschließende Prüfung unter Windows x64 bestanden. `npm run check` mit 9.381 bestandenen und 37 übersprungenen Tests, Build, Einstiegsbudget und Qualitätsprüfung. `npm run quality:change -- --base 6010b0862` ohne Befund in 101 geänderten Dateien. 50 Browserfälle in Chromium und WebKit bestanden. Beide optionalen CLI-Proben mit isoliertem Profil und lokalem Modellersatz separat bestanden. Keine authentifizierten Modellaufrufe und keine Paketprüfung in diesem Durchgang. Zur Prüfung im Board.
