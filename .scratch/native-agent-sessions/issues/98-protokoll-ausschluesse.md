---
stage: verify
references: ["docs/harness-details.md","src/shared/harness/turns.ts"]
---

# 98: Vertrauliche Dateien von der Diff-Aufbewahrung ausnehmen

**What to build:** Ergänze die Maskierung bekannter Schlüsselformate um Ausschlüsse vor dem Schreiben lokaler Diffs.

**Type:** task

**Status:** claimed

**Priorität:** P0

## Abnahmekriterien

- [x] Eine Vorschau zeigt, welche Regeln für Projekt und Pfad gelten. Globale Ausschlüsse greifen auch bei aktivierter Aufbewahrung.
  - Beleg: test · journal.test.ts prüft globale und lokale Treffer, einschließlich ausgeblendeter Pfade · dae28cad7
- [x] Bei ausgeschlossenen Dateien gelangen weder Inhalt noch sensible Pfade in das zusätzliche Diff-Protokoll. Die Ansicht erklärt die Lücke.
  - Beleg: test · native-run-logs.test.ts prüft die Aufnahme, journal.test.ts den Hinweis omitted · dae28cad7
- [x] Tests für Umbenennungen, Windows-Pfade und geänderte Regeln prüfen neue Aufzeichnungen sowie den Umgang mit vorhandenen Daten.
  - Beleg: test · journal.test.ts prüft beide Namen, Windows-Pfade, Suche und Löschvorschau nach Regeländerung · dae28cad7

## Comments

- 2026-12-23, [CI grün für dae28cad7](https://github.com/MichaelKayos/Minimap/actions/runs/51272789385/job/158388125898) mit Linux-Electron und Abdeckung. Lokal liefen check:fast, quality:change und 224 betroffene Windows-Electron-Fälle mit Testdaten. Kein Test mit echten Konten oder unter macOS.
- [Schnellprüfung](https://github.com/MichaelKayos/Minimap/actions/runs/51264352607/job/158353730264) und quality:change meldeten `Unused exports (4)` (rowOf, diffId, hit, storagePlan), lokal zusätzlich eine Dopplung in harness-details/index.ts. Exporte entfernt und Ordnerprüfung geteilt. Lokale Vorprüfungen meldeten `StorageRows.vue(36,63): TS2339 Property 'sequence' does not exist` und `968612 Bytes > 962060`. Auswahl korrigiert und Texte nachgeladen.
- [ESLint](https://github.com/MichaelKayos/Minimap/actions/runs/51265221971/job/158358304433) meldete `JournalStorage.vue:46:26 no-restricted-syntax` und `output.test.ts:459:1 max-lines (454/450)`, [Coverage und fallow](https://github.com/MichaelKayos/Minimap/actions/runs/51265221971/job/158361804563) meldete `2 Funktionen über einer Schwelle, Deckel 0`. Speichern in den Store verlegt, Funktionen geteilt und Tests ergänzt.
- Lokales npm run check und [ESLint](https://github.com/MichaelKayos/Minimap/actions/runs/51268384005/job/158371433669) nach dem Abgleich mit main ergaben `claude-native/index.ts:431:1 File has too many lines (412). Maximum allowed is 400`. Verbrauchsereignisse ausgelagert. Lint, Build und Budget danach einzeln erfolgreich.
- Die Regeln schützen das zusätzliche Diff-Protokoll. Chattexte bleiben unverändert. Altbestände in anderen Projekten dort gesondert bereinigen.
- Nachtrag zum selben lokalen Lauf von `npm run check` während des Adapterumbaus (31 012 bestanden, 69 übersprungen, 2 fehlgeschlagen). `claude-paths-recording.test.ts: TypeError: probeAuth is not a function` trat im frischen Prozess nicht mehr auf (39/39). `mcp-server-mode.test.ts: keine Antwort auf initialize nach 20000 ms` trat unter Windows beim ersten Nachlauf erneut auf. Einzeln bestanden beide MCP-Fälle mit unveränderter Frist. [CI für ded928cf4](https://github.com/MichaelKayos/Minimap/actions/runs/51277661328/job/158404378085) ist grün.
- [Schnellprüfung nach Änderung der Basis](https://github.com/MichaelKayos/Minimap/actions/runs/51286310875/job/158426063829) meldete `tests/fakes/platform.ts(237,84): TS2304: Cannot find name 'ClaudePrintResult'`. Den neuen Helfer aus main auf AgentCliResult umgestellt.
