---
stage: verify
---

# 06: Worktree vorbereiten

**What to build:** Nach dem Anlegen kopiert Minimap die Dateien aus `.worktreeinclude` und führt die Befehle aus `.minimap/worktree.json` aus (sonst die Installation passend zur Lockdatei), sichtbar als Schritte im Aufbau.

**Type:** task

**Blocked by:** 04

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Abschnitt „Vorbereitung“; Hintergrund in der [Recherche](../research/best-practices-2026-12-09.md).

## Abnahmekriterien

- [x] Ignorierte Dateien, die ein Muster in `.worktreeinclude` trifft, werden in den Worktree kopiert (Format wie bei Claude Code).
- [x] `.minimap/worktree.json` mit `setup.windows` und `setup.posix`; Format in `docs/agents/issue-tracker.md` beschrieben.
- [x] Ohne Befehle erkennt Minimap die Lockdatei und installiert (`npm ci`, `pnpm install`, `yarn`, `bun install`, `uv sync` …); ohne Lockdatei kein Setup-Schritt. `node_modules` wird nicht verlinkt.
- [x] Neue Schritte im Aufbau: „Worktree wird angelegt“, „Dateien werden kopiert“, „Worktree wird vorbereitet“, mit aufklappbarer Ausgabe.
- [x] Scheitert ein Schritt, steht er als *gescheitert* da mit „Trotzdem starten“ und „Abbrechen“; der Worktree bleibt.
- [x] Die Einrichtung („Projekt einrichten …“) kennt `.minimap/worktree.json` nicht als Pflicht; die Einrichtungs-Session darf sie vorschlagen.
- [x] Unit-Tests für Lockdatei-Erkennung und das Lesen von `worktree.json`; e2e für einen gescheiterten Setup-Schritt.

## Comments

**2026-12-10:** Gebaut in Welle 2 (Commits `0081be42`..`31fcf711`), Prüfung am Ende. Offen zur Entscheidung: Die Befehle aus `.minimap/worktree.json` (oder die Installation nach der Lockdatei) laufen ohne Rückfrage.

**2026-12-10:** Entscheidung Q34 (Nutzer): Vorbereitungsbefehle laufen erst nach Zustimmung je Ordner und Befehlsliste, lokal gespeichert; der Aufbau zeigt die Befehle mit „Ausführen“ / „Ohne Vorbereitung starten“. Wird in der Fix-Runde nach dem Review gebaut.

**2026-12-10:** Gebaut, geprüft und in die Prüfspalte. Ergebnisse am Ende (Stand `db023535`): E2E-Stufe fake 157/157 grün; `quality:change -- --base f98fcacf` ohne neuen Befund; Typprüfung, Lint, Build, Budget und `quality` grün. `npm test` unter Last mit 9 Ausfällen (Zeitlimits in Lint-Regeltests, `templates.test.ts`, `explorer/watch.test.ts`), alle 59 Tests der fünf Dateien allein grün. Review (Spec, Zusammenspiel, Standards) mit Fix-Runde; Durchgang Verbesserung und Politur.
Von Hand prüfen: Rückfrage Q34 vor der ersten Vorbereitung, dann keine Rückfrage bei gleicher Befehlsliste.

**2026-12-11:** Nach dem Merge von PR 20 (`4360d4a6`, 85 Konflikte gelöst) neu geprüft auf `09d50fbd`: `npm run check` grün (7600 Tests, Budget 679 kB von 960 kB); `quality:change` gegen den PR-20-Branch ohne neuen Befund. E2E-Stufe fake 171 grün, 7 rot; dieselben 7 scheitern auf `4360d4a6` ohne dieses Feature (Zwischenablage in 01, 02, 10, 11, 12). Die Rastermessung in 05 stockt gelegentlich auch auf der Basis (Leerlauf im Hauptprozess, kein Code der App).
