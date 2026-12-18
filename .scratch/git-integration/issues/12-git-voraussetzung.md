---
stage: verify
---

# 12: Git als Entwicklungsvoraussetzung prüfen

**What to build:** Gemeinsame Installationserkennung mit Versionsgrenze, erneuter Prüfung und Wiederherstellung.

**Type:** task

**Status:** resolved

## Abnahmekriterien

- [x] Die Startseite zeigt Pfad und Version. Fehlendes, zu altes und unbrauchbares Git sind unterscheidbar. Erneute Prüfung ab 2.45 ohne veraltete Freigabe.
- [x] Entwicklungszugriff und Wiederanbindung bleiben getrennt. Ein gewöhnlicher Ordner oder ein Repository ohne ersten Commit ist kein Installationsfehler.
- [x] Keine stille Installation, Initialisierung oder Vertrauensänderung. Nicht vertrauenswürdige und nicht lesbare Repositories erhalten eigene Rückmeldungen.
- [x] Windows-Proben, Komponenten, IPC und Electron einschließlich erneuter Prüfung bestehen.

## Comments

15.12.2026 · D23, GP-01/02/12. [Entscheidung](../../../docs/adr/0024-git-voraussetzung.md). Qualifikation der übrigen Systeme in Welle 4.

15.12.2026 · Erster Gesamtlauf von `npm run check` und anschließende Änderungsprüfung fehlgeschlagen. Ausgabe des blockierenden Schritts nach 13.363 bestandenen Tests

```text
> fallow health
  src/renderer/src/components/setup/GitRequirement.vue:50 <template>
  tests/fakes/platform.ts:308 runGit
  src/main/ipc/routes/git-writer.ts:11 operation

3 Funktionen über einer Schwelle, Deckel 0: Es kam etwas hinzu.
```

Danach Zustandsanzeige und Git-Ersatz vereinfacht und sieben Warnungsfälle ergänzt. Auf `1c0224397` bestanden `npm run check` und `npm run quality:change` gegen ae49e8c39 und a59cd3420. Beide Browser und die serielle Electron-Gesamtprüfung bestanden. [Erstläufe, Gegenproben und Grenzen](../specs/welle-1.md). Zur gemeinsamen Prüfung vorgelegt.

15.12.2026 · Nach gemeinsamer Abnahme ausdrücklich geschlossen. [Prüfung der Welle 1](../specs/welle-1.md), Quellstand `1c0224397`. Git 2.45 bleibt die vorläufige Untergrenze.
