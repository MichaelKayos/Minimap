---
stage: verify
---

# 19: M4 · Änderungen zusammen prüfen und kommentieren

**What to build:** Änderungen aus dem Chat heraus überblicken und gezielt nacharbeiten.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Geänderte Dateien, Umfang und Prüfstand für Auftrag, Session und Arbeitskopie zusammenführen. Herkunft und unvollständige Nachweise kennzeichnen.
- [x] Einheitliche und geteilte Diffansicht, Öffnen im Editor, geprüfte Fassungen und mehrere Kommentare an Zeilen oder Bereichen unterstützen.
- [x] Ausgewählte Änderungen einzeln zum Commit vormerken oder aus der Vormerkung nehmen. Veraltete Vergleiche ablehnen.

## Comments

Arbeitskopie und Index wurden in einem temporären Git-Projekt geprüft, einschließlich CRLF und abweichender Stände. Bei unklarer Zuordnung oder nicht darstellbaren Inhalten bleibt die Bearbeitung gesperrt. Die Git-Ansicht unterstützt am Stamm der Arbeitskopie bis zu 64 Einträge und normale Textdateien bis 128 KiB.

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
