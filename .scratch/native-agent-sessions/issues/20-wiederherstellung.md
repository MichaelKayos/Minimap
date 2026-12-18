---
stage: verify
---

# 20: M4 · Prüfpunkte und selektive Wiederherstellung

**What to build:** Vor Änderungen einen Rückweg anbieten und fremde Änderungen erhalten.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Vor Änderungen Prüfpunkte anlegen und betroffene Dateien vor dem Wiederherstellen zur Auswahl und Bestätigung zeigen.
- [x] Dateien oder einzelne Änderungen nur bei sicherer Zuordnung zurücksetzen. Bestehende und spätere manuelle Änderungen schützen.
- [x] Frühere Nachrichten bearbeiten, erneut verwenden und einen eigenen Gesprächszweig beginnen. Gespräch und Dateien getrennt oder zusammen wiederherstellen, ohne einen zweiten Schreiber für denselben Thread zu starten.

## Comments

Eine Abzweigung erzeugt einen eigenen Thread mit sichtbar bearbeitbarem Gesprächsauszug. Der alte Thread bleibt bestehen. Für die Wiederherstellung hält der Hauptprozess bis zu 32 belegte Änderungen im Speicher. Bei einem Konflikt endet die dateiweise Wiederherstellung. Unbekannte Shell-Änderungen und nachträgliche fremde Bearbeitungen werden nicht zurückgesetzt.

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
