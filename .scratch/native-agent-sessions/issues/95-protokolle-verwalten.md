---
stage: verify
references: ["docs/harness-details.md","src/shared/harness/turns.ts"]
---

# 95: Speicherverbrauch und Aufbewahrung von Laufprotokollen steuern

**What to build:** Zeige die lokale Belegung je Projekt und Session. Erlaube zeitliche und größenbezogene Grenzen sowie das gezielte Löschen gespeicherter Diffs.

**Type:** task

**Status:** claimed

**Priorität:** P0

## Abnahmekriterien

- [x] Vor der Bestätigung zeigt eine Vorschau betroffene Sessions, Zeiträume und freizugebenden Speicher. Abbrechen ändert nichts.
  - Beleg: test · Journal.test.ts prüft Vorschau und Abbruch, journal.test.ts Größe und Alter · dae28cad7
- [x] Das Löschen einzelner Diffs erhält Chat, Kosten und übrige Züge. Eine spätere Sicherung oder ein Neustart holt die Diffs nicht zurück.
  - Beleg: test · journal.test.ts lädt nach erneutem Speichern Chat, Kosten und übrige Diffs neu · dae28cad7
- [x] Ein laufender Schreibvorgang, ein Fehler beim Speichern und eine inzwischen geänderte Auswahl sind durch Tests abgedeckt.
  - Beleg: test · journal.test.ts prüft busy, storage mit Rücknahme und stale · dae28cad7

## Comments

- 2026-12-23, [CI grün für dae28cad7](https://github.com/MichaelKayos/Minimap/actions/runs/51272789385/job/158388125898) mit Linux-Electron und Abdeckung. Lokal liefen check:fast, quality:change und 224 betroffene Windows-Electron-Fälle mit Testdaten. Kein Test mit echten Konten oder unter macOS.
- [Schnellprüfung](https://github.com/MichaelKayos/Minimap/actions/runs/51264352607/job/158353730264) und quality:change meldeten `Unused exports (4)` (rowOf, diffId, hit, storagePlan), lokal zusätzlich eine Dopplung in harness-details/index.ts. Exporte entfernt und Ordnerprüfung geteilt. Lokale Vorprüfungen meldeten `StorageRows.vue(36,63): TS2339 Property 'sequence' does not exist` und `968612 Bytes > 962060`. Auswahl korrigiert und Texte nachgeladen.
- [ESLint](https://github.com/MichaelKayos/Minimap/actions/runs/51265221971/job/158358304433) meldete `JournalStorage.vue:46:26 no-restricted-syntax` und `output.test.ts:459:1 max-lines (454/450)`, [Coverage und fallow](https://github.com/MichaelKayos/Minimap/actions/runs/51265221971/job/158361804563) meldete `2 Funktionen über einer Schwelle, Deckel 0`. Speichern in den Store verlegt, Funktionen geteilt und Tests ergänzt.
- Lokales npm run check und [ESLint](https://github.com/MichaelKayos/Minimap/actions/runs/51268384005/job/158371433669) nach dem Abgleich mit main ergaben `claude-native/index.ts:431:1 File has too many lines (412). Maximum allowed is 400`. Verbrauchsereignisse ausgelagert. Lint, Build und Budget danach einzeln erfolgreich.
- Grenzen greifen bei Bestätigung und neuer Aufzeichnung. Nach der Designprüfung bleiben Löschumfang und Warnung sichtbar.
- Nachtrag zum selben lokalen Lauf von `npm run check` während des Adapterumbaus (31 012 bestanden, 69 übersprungen, 2 fehlgeschlagen). `claude-paths-recording.test.ts: TypeError: probeAuth is not a function` trat im frischen Prozess nicht mehr auf (39/39). `mcp-server-mode.test.ts: keine Antwort auf initialize nach 20000 ms` trat unter Windows beim ersten Nachlauf erneut auf. Einzeln bestanden beide MCP-Fälle mit unveränderter Frist. [CI für ded928cf4](https://github.com/MichaelKayos/Minimap/actions/runs/51277661328/job/158404378085) ist grün.
- [Schnellprüfung nach Änderung der Basis](https://github.com/MichaelKayos/Minimap/actions/runs/51286310875/job/158426063829) meldete `tests/fakes/platform.ts(237,84): TS2304: Cannot find name 'ClaudePrintResult'`. Den neuen Helfer aus main auf AgentCliResult umgestellt.
