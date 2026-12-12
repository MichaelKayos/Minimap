---
stage: verify
---

# 07: Was der Agent über seinen Worktree erfährt

**What to build:** Eine Session im Worktree bekommt Umgebungsvariablen (Name, Branch, Basis, Port-Block) und einen kurzen, sichtbaren Absatz am Ende der ersten Nachricht; Vorlagen bekommen die Platzhalter `{{worktree}}`, `{{branch}}`, `{{base}}`.

**Type:** task

**Blocked by:** 04

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Abschnitt „Vorbereitung“.

## Abnahmekriterien

- [x] Vorbereitung und `claude`-Prozess bekommen `MINIMAP_WORKTREE`, `MINIMAP_WORKTREE_BRANCH`, `MINIMAP_WORKTREE_BASE` und `MINIMAP_PORT_BASE`; jeder Worktree hat einen eigenen Block von 10 Ports, der sich nicht mit einem anderen überschneidet.
- [x] Bei einem Start im Worktree hängt Minimap einen festen Absatz an die erste Nachricht: Worktree, Branch, Basis, „committe auf diesem Branch, merge nicht selbst“, Pfad des Tickets im Worktree. Er steht in der Vorschau und ist dort bearbeitbar.
- [x] Platzhalter `{{worktree}}`, `{{branch}}`, `{{base}}` in Vorlagen; ohne Worktree werden sie leer.
- [x] Format der Platzhalter in `docs/agents/issue-tracker.md` ergänzt.
- [x] Unit-Tests für Absatz, Platzhalter und Vergabe der Port-Blöcke.

## Comments

**2026-12-10:** Gebaut in Welle 2 (Commits `8c477369`..`82a15e11`), Prüfung am Ende. Unbewiesen: ob die Variablen eine mit `claude --bg` gestartete Session erreichen (Hintergrunddienst); Schnellstarts ohne Nachricht bekommen keinen Absatz.

**2026-12-10:** Gebaut, geprüft und in die Prüfspalte. Ergebnisse am Ende (Stand `db023535`): E2E-Stufe fake 157/157 grün; `quality:change -- --base f98fcacf` ohne neuen Befund; Typprüfung, Lint, Build, Budget und `quality` grün. `npm test` unter Last mit 9 Ausfällen (Zeitlimits in Lint-Regeltests, `templates.test.ts`, `explorer/watch.test.ts`), alle 59 Tests der fünf Dateien allein grün. Review (Spec, Zusammenspiel, Standards) mit Fix-Runde; Durchgang Verbesserung und Politur.
Von Hand prüfen: ob die `MINIMAP_*`-Variablen in einer mit `claude --bg` gestarteten und einer fortgesetzten Session ankommen (`echo $MINIMAP_PORT_BASE`).

**2026-12-11:** Nach dem Merge von PR 20 (`4360d4a6`, 85 Konflikte gelöst) neu geprüft auf `09d50fbd`: `npm run check` grün (7600 Tests, Budget 679 kB von 960 kB); `quality:change` gegen den PR-20-Branch ohne neuen Befund. E2E-Stufe fake 171 grün, 7 rot; dieselben 7 scheitern auf `4360d4a6` ohne dieses Feature (Zwischenablage in 01, 02, 10, 11, 12). Die Rastermessung in 05 stockt gelegentlich auch auf der Basis (Leerlauf im Hauptprozess, kein Code der App).
