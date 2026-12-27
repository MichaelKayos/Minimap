---
stage: verify
---

# 13: Eine manuelle Ausnahme an die aktuelle Git-Aktion binden

**What to build:** Nur ergänzende Vorschaufehler nach ausdrücklicher Entscheidung übergehen. Keine pauschale Freigabe von Schreibzugriffen.

**Type:** task

**Status:** resolved

## Abnahmekriterien

- [x] Normale Aktionen benötigen keine zusätzliche Bestätigung. Bei bekannter Belegung nennt die Frage die Aktion und die Schreiber. Abbrechen ist die sichere Vorgabe.
- [x] Eine fehlende ergänzende Vorschau lässt sich einmalig bestätigen. Die verbindliche Belegung, ungewisse Prozesszustände und nicht teilbare Arbeit bleiben geschützt.
- [x] Neue Schreiber, abgelaufene Fenster, ausgetauschte Ordner und geänderter Git-Stand entwerten die Freigabe. Automatische Aufträge übernehmen sie nicht.
- [x] Die Gegenproben in beiden Startrichtungen einschließlich verzögerter Programmsuche und Prozessende bestehen.

## Comments

15.12.2026 · D20–D22, GP-07/08/09. [Entscheidung](../../../docs/adr/0024-git-voraussetzung.md). Keine Freischaltung von Commit-, Push- oder Löschfunktionen in dieser Welle.

15.12.2026 · Erster Gesamtlauf von `npm run check` und anschließende Änderungsprüfung fehlgeschlagen. Ausgabe des blockierenden Schritts nach 13.363 bestandenen Tests

```text
> fallow health
  src/renderer/src/components/setup/GitRequirement.vue:50 <template>
  tests/fakes/platform.ts:308 runGit
  src/main/ipc/routes/git-writer.ts:11 operation

3 Funktionen über einer Schwelle, Deckel 0: Es kam etwas hinzu.
```

Danach Zustandsanzeige und Git-Ersatz vereinfacht und sieben Warnungsfälle ergänzt. Auf `1c0224397` bestanden `npm run check` und `npm run quality:change` gegen ae49e8c39 und a59cd3420. Beide Browser und die serielle Electron-Gesamtprüfung bestanden. [Erstläufe, Gegenproben und Grenzen](../specs/welle-1.md). Zur gemeinsamen Prüfung vorgelegt.

15.12.2026 · Nach gemeinsamer Abnahme ausdrücklich geschlossen. [Prüfung der Welle 1](../specs/welle-1.md), Quellstand `1c0224397`. Die Ausnahme gilt nur für den manuell bestätigten Versuch.
