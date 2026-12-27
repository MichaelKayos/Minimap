---
stage: verify
---

# 09: Studio-Start an einen zustellbaren Prototyp binden

**What to build:** Ungeeignete Ziele vor dem Start mit Grund sperren oder den gemeinsamen Startbeleg bis zur Zuordnung durchreichen. Die Chat-Zustellung bleibt Studio 23.

**Type:** task

**Status:** resolved

[IR-09](../specs/befunde.md) · P1 · Studio und Anbieter · Integrationslücke · 2–3 PT · Sicherheit hoch · Vor Merge ja

## Auswirkung

Bei bevorzugtem Chat oder direktem Terminal kann ein Agent starten, ohne dass der erwartete Prototyp verknüpft wird.

## Ziel

Ungeeignete Ziele vor dem Start mit Grund sperren oder den gemeinsamen Startbeleg bis zur Zuordnung durchreichen. Die Chat-Zustellung bleibt Studio 23.

## Schritte zum Nachstellen

Aus Studio einen Prototyp mit vorbelegtem nativem oder direktem Ziel beginnen. Beide Wege verlassen submit vor dem Ereignis start.

src/renderer/src/stores/studio.ts:242–278, components/dialogs/NewSessionDialog.vue:141–189, EnvironmentDialogs.vue:87–94 und src/main/studio/handoff-queue.ts:185–188,283–284. Nur der herkömmliche Start erreicht expectStart.

## Abnahmekriterien

- [x] Drei Zielarten und Abbruch prüfen. Pro bestätigtem unterstütztem Start genau ein zugeordneter Prototyp, sonst null Prozesse.
- [x] Bestehende ungeeignete Ziele sind vor der Zuweisung erkennbar. Kein stiller Wechsel des Anbieters.

## Comments

Nur Vorschlag aus dem [Integrationsreview](../specs/verbesserungsplan.md). Keine zwingende Vorarbeit innerhalb dieses Bereichs. [Prüfstand und Belege](../specs/pruefprotokoll.md).

14.12.2026 · Erster Lauf von `npm run check` abgebrochen (Exit 2). Der Registertest war während des Lint-Laufs nach `tests/unit/main/app/` verschoben worden. Ausgabe von ESLint 10.16.0 (Pfad gekürzt) `Error: ENOENT: no such file or directory, open '…\tests\unit\main\ipc\routes\handoff-terminal.test.ts'`. Gesamtlauf mit endgültiger Dateiliste neu gestartet.

14.12.2026 · Zweiter Lauf von `npm run check` (Exit 1) nach 12.641 bestandenen Tests bei `fallow health` gestoppt. Ausgabe `src/main/ipc/routes/new-session.ts:131 reserveManual` · `1 Funktionen über einer Schwelle, Deckel 0: Es kam etwas hinzu.` (CRAP 42,0 bei 0 % Abdeckung). Drei Routentests für Belegung, Umgebungswechsel und Widerruf ergänzt.

14.12.2026 · `npm run check` und `npm run quality:change -- --base b43da6fbf` bestanden. [Umsetzung, Regressionstests und verbleibende Grenzen](../specs/welle-b-pruefung.md). Zur gemeinsamen Prüfung vorgelegt.

14.12.2026 · Nachprüfung · Die Zuordnung beim Öffnen bleibt für Start und Reparatur maßgeblich. Eine neuere Zuordnung bleibt bei einem Konflikt erhalten. [Gegenproben und Grenzen](../specs/welle-b-nachpruefung.md). Erster Korrekturlauf von `npm run check` (Exit 1) nach 12.661 bestandenen Tests bei `fallow health`. Ausgabe `tests/unit/main/app/resume-writer.test.ts:86 <arrow>` · `1 Funktionen über einer Schwelle, Deckel 0: Es kam etwas hinzu.` Erwartungswerte in einer Tabelle zusammengefasst (`c8c155eb5`). Änderungsprüfung bestanden. Zur erneuten Abnahme offen.

14.12.2026 · Erneuter Gesamtlauf auf `b78e8dae9` unter Windows bestanden. `npm run check` meldete null Funktionen über der Schwelle, die simulierte Electron-Stufe 234 bestandene Fälle und einen übersprungenen Linux-Fall. Anschließend wurden in zwei Tests die Pfadregeln an das Betriebssystem des Testverzeichnisses gebunden. [Prüfprotokoll](../specs/welle-b-nachpruefung.md).

14.12.2026 · Nach gemeinsamer Prüfung und ausdrücklicher Zustimmung auf `ec7f59c3c` geschlossen. Die erwartete Zuordnung bleibt ab dem Öffnen erhalten. Bei einem Konflikt bleibt die neuere Zuordnung bestehen. Die Reparatur bleibt in der geöffneten Umgebung verfügbar, die native Zustellung bleibt Studio 23. [Nachprüfung](../specs/welle-b-nachpruefung.md).
