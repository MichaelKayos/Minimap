---
stage: verify
references: ["docs/harness-details.md","src/shared/harness/turns.ts"]
---

# 94: Änderungen einer Datei über mehrere Sessions verfolgen

**What to build:** Zeige für eine Datei, welche Aufträge sie verändert haben und welche Commits dazu belegt sind.

**Type:** task

**Status:** claimed

**Priorität:** P0

## Abnahmekriterien

- [x] Die Zeitachse führt von einem Dateipfad zu Session, Zug und geprüftem Diff, auch nach Neustart und jenseits der ersten 100 Züge.
  - Beleg: test · journal.test.ts prüft Neustart und Zug 1 bei 110 Zügen pro Session · dae28cad7
- [x] Gleiche Pfade in anderen Projekten bleiben getrennt. Umbenennungen verbinden nur belegte Vorgänger.
  - Beleg: test · journal.test.ts trennt Projekte und vergleicht denselben Pfad mit und ohne gemeldete Umbenennung · dae28cad7
- [x] Die Ansicht unterscheidet bestätigte Commit-Zuordnung, Session-Bezug und reine Pfadbeobachtung. Ein Sprung zurück erhält die Auswahl.
  - Beleg: test · Journal.test.ts prüft Rücksprung und journal.test.ts die Kennzeichnung der Diff-Belege · dae28cad7

## Comments

- 2026-12-23, [CI grün für dae28cad7](https://github.com/MichaelKayos/Minimap/actions/runs/51272789385/job/158388125898) mit Linux-Electron und Abdeckung. Lokal liefen check:fast, quality:change und 224 betroffene Windows-Electron-Fälle mit Testdaten. Kein Test mit echten Konten oder unter macOS.
- [Schnellprüfung](https://github.com/MichaelKayos/Minimap/actions/runs/51264352607/job/158353730264) und quality:change meldeten `Unused exports (4)` (rowOf, diffId, hit, storagePlan), lokal zusätzlich eine Dopplung in harness-details/index.ts. Exporte entfernt und Ordnerprüfung geteilt. Lokale Vorprüfungen meldeten `StorageRows.vue(36,63): TS2339 Property 'sequence' does not exist` und `968612 Bytes > 962060`. Auswahl korrigiert und Texte nachgeladen.
- [ESLint](https://github.com/MichaelKayos/Minimap/actions/runs/51265221971/job/158358304433) meldete `JournalStorage.vue:46:26 no-restricted-syntax` und `output.test.ts:459:1 max-lines (454/450)`, [Coverage und fallow](https://github.com/MichaelKayos/Minimap/actions/runs/51265221971/job/158361804563) meldete `2 Funktionen über einer Schwelle, Deckel 0`. Speichern in den Store verlegt, Funktionen geteilt und Tests ergänzt.
- Lokales npm run check und [ESLint](https://github.com/MichaelKayos/Minimap/actions/runs/51268384005/job/158371433669) nach dem Abgleich mit main ergaben `claude-native/index.ts:431:1 File has too many lines (412). Maximum allowed is 400`. Verbrauchsereignisse ausgelagert. Lint, Build und Budget danach einzeln erfolgreich.
- Umbenennungen erfordern einen gemeldeten Vorgänger. Die Zeitachse rät keine Commit-Zuordnung.
- Nachtrag zum selben lokalen Lauf von `npm run check` während des Adapterumbaus (31 012 bestanden, 69 übersprungen, 2 fehlgeschlagen). `claude-paths-recording.test.ts: TypeError: probeAuth is not a function` trat im frischen Prozess nicht mehr auf (39/39). `mcp-server-mode.test.ts: keine Antwort auf initialize nach 20000 ms` trat unter Windows beim ersten Nachlauf erneut auf. Einzeln bestanden beide MCP-Fälle mit unveränderter Frist. [CI für ded928cf4](https://github.com/MichaelKayos/Minimap/actions/runs/51277661328/job/158404378085) ist grün.
- [Schnellprüfung nach Änderung der Basis](https://github.com/MichaelKayos/Minimap/actions/runs/51286310875/job/158426063829) meldete `tests/fakes/platform.ts(237,84): TS2304: Cannot find name 'ClaudePrintResult'`. Den neuen Helfer aus main auf AgentCliResult umgestellt.
