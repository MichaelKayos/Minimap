---
stage: verify
---

# 12: Import und Rücknahme durchgängig prüfen

**What to build:** Die erste Ausbaustufe mit isolierten Quellen, Zielen und Profilen als Nutzerreise absichern.

**Type:** task

**Blocked by:** 10, 11

**Status:** ready-for-agent

[Ausbaustufe 1.0](../specs/import-plan.md) · [Spezifikation](../specs/import.md)

## Abnahmekriterien

- [x] Ein Ordner mit Namenskonflikt, ignorierter und sensibler Datei durchläuft Vorschau, Import und Verlauf. Quelle und Git-Index bleiben unverändert.
- [x] Nach Neustart schützt die Rücknahme eine lokale Änderung und stellt ein überschriebenes Original wieder her. Ein Abbruch lässt sich fortsetzen.
- [x] Die Prüfung dokumentiert Plattform, Bedienbarkeit bei großem Baum und offene Plattformfälle. Es werden keine echten Benutzerdaten verwendet.

## Comments

21.12.2026 · Welle 8. Gebaut in f5a99d1d4, b191abfff. Windows x64, isolierte Testordner und Profile. Die Electron-Journey für Ordnerimport, Neustart und Rücknahme bestand einzeln. Die Oberfläche wurde bei 1030 und 1280 Pixeln geprüft. Die Komponentenprüfung umfasst 2.050 Einträge, der Speichertest Abbruch und Fortsetzen nach Neustart. Ausführungsrechte unter macOS und Linux sowie native Dialoge auf diesen Plattformen bleiben separat zu prüfen.

Der erste Lauf von `npm run check` scheiterte bei der Typprüfung. Beide Stellen wurden korrigiert, `npm run typecheck` bestand anschließend.

```text
src/main/outside-file-sync/index.ts(158,5): error TS2322: Type '{ readonly reason: "busy"; value?: never; } | { value: boolean; reason?: never; } | { value: string; }' is not assignable to type 'ImportResult<string>'.
src/renderer/src/frame/ribbon-entries.ts(115,5): error TS2322: Type '{ text: string; tone: "needs-you"; } | undefined' is not assignable to type 'AreaCount | undefined'.
  Property 'spoken' is missing in type '{ text: string; tone: "needs-you"; }' but required in type 'AreaCount'.
```

Ergänzung zum ersten Durchlauf von `npm run check`. Die Tests liefen während der Zusammenführung. Zwei Tests lagen zum Zeitpunkt des Aufrufs bereits an anderer Stelle. Nach der Korrektur von Kanalnamen und Ergebnisform sowie dem Wechsel auf eine kontrollierte Uhr für die erneute Vorschau bestanden alle sechs betroffenen Testdateien mit 22 Tests. Die Zeitüberschreitung der Clickdummy-Werkbank trat bei der Wiederholung nicht auf.

```text
FAIL tests/unit/renderer/src/outside-import/report.node.test.ts — ENOENT: no such file or directory
FAIL tests/unit/main/outside-file-sync/import.test.ts — Cannot find module
FAIL tests/unit/scripts/clickdummy/kit.test.ts:29 — TestTimeoutError: Test timed out in 5000ms.
FAIL tests/lint/ergebnisformen.test.ts:95 — Neuer Abweichler: ImportResult
FAIL tests/unit/renderer/src/components/outside-import/ImportView.test.ts — expected "vi.fn()" to be called 2 times, but got 1 times
FAIL tests/unit/shared/contract/channels.test.ts — expected [ 'outsideImport.state', …(7) ] to deeply equal []
Test Files  6 failed | 1627 passed (1633)
Tests  4 failed | 15697 passed | 44 skipped (15745)
```

Erster Electron-Gesamtlauf mit Testdaten in zwei Teilen, 161 von 163 bestanden. In Job 04 erschien die Rückfrage beim Mehrfachlöschen nicht rechtzeitig. Job 16 erwartete neun statt zehn Schaltflächen. Nach Anpassung des Ribbon-Tests fiel bei der gemeinsamen Wiederholung der aus dem Importtest verbliebene Hinweis auf eine geschützte Änderung auf. Der Importtest räumt den eigenen Verlauf nach einem Neustart auf. Danach bestanden alle fünf Fälle aus Löschen, Import und Leiste gemeinsam.

Der zweite Durchlauf von `npm run check` bestand Format, Typprüfung, Lint, Build, Einstiegsbudget und alle 15.706 ausgeführten Tests. 44 Fälle waren plattformspezifisch ausgenommen. Die Qualitätsprüfung meldete noch eine Funktion über dem Grenzwert.

```text
> fallow health
  src/main/outside-file-sync/index.ts:142 start
1 Funktionen über einer Schwelle, Deckel 0: Es kam etwas hinzu. Funktion teilen oder testen (`npm run quality -- health` zeigt Einzelheiten).
```

In ea52b59e5 ist die Prüfung der fertigen Vorschau getrennt. Der zusätzliche Test verhindert den Start vor dem Ende der Vorschau und nach einer geänderten Freigabe.

Nach der Testbereinigung und dem zusätzlichen Test für Einfügen und Drop bestand die gesamte Electron-Stufe mit Testdaten aus 45, 48 und 70 Fällen. Alle 163 bestanden ohne Auslassungen. Grundlage war der Build vor der abschließenden Aufteilung der Startfunktion.

21.12.2026 · Geprüft auf Windows x64 bis ea52b59e5. `npm run check` und `npm run quality:change -- --base 30fb9f4c4` bestanden. Im Review bitte prüfen: Systemdialoge, Dateilisten aus dem Dateimanager, Wechseldatenträger und Rechte auf macOS und Linux gegenprüfen.

Abschlussprüfung mit 1.633 Testdateien, 15.708 bestandenen Tests und 44 plattformbedingten Auslassungen. Fallow meldete keine neuen Befunde. Nach der letzten Aufteilung der Startfunktion bestanden im frischen Electron-Build erneut alle fünf Fälle zu Löschen, Import und Leiste. Die englische Übersicht und der leere Verlauf waren mit der Tastatur erreichbar. Die Tests zu Drop und Zwischenablage verwenden nachgebildete Dateilisten.

22.12.2026 · PR #304 integriert main bis 3b7d25b25. 120 gezielte Tests bestanden, ebenso die beiden Electron-Journeys zum Import und zur Navigation. Beim ersten Zusammenführen war das Modul in der falschen Zone freigegeben. Der Zusammenbau kennt nun die öffentliche Schnittstelle. Der Dialogport verlangt nur die beiden verwendeten Methoden. Zwei Testdaten für Erweiterungen enthalten nun den zusätzlichen Navigationsknopf. Die erneute Prüfung mit `npm run quality:change -- --base origin/main` bestand.

```text
fallow architecture --boundaries --config .fallowrc.main.jsonc
4 boundary violations (assembly → outside-file-sync)
outside-import.test.ts(96,115): error TS2345: missing chooseSaveFile, writeChosenFile, chooseFile
plugin-areas.node.test.ts(46,7), user-areas.node.test.ts(87,7): error TS2345: Property 'onImports' is missing
```
