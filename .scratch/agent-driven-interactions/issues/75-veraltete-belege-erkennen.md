---
stage: verify
---

# 75: `check` meldet veraltete Belege

**What to build:** `check` sagt, welche Belege einer Diagrammdatei seit ihrer `revision` ins Leere zeigen oder auf geändertem Code stehen, damit ein Diagramm nicht unbemerkt veraltet.

**Type:** task

**Status:** ready-for-human

Plan: [Diagramme ohne laufende App](../specs/diagramme-ohne-app.md). Auftrag des Nutzers vom 24. Dezember 2026.

## Abnahmekriterien

- [x] `check` nennt jeden Beleg, dessen Datei sich seit der `revision` geändert hat, mit Diagramm, Teil und Stelle.
  - Beleg: test · tests/unit/scripts/diagrams-cli.test.ts („check meldet Belege in seither geänderten Dateien“, „nennt geänderte und neue Dateien ab dem Projektordner“) · e80ae4271
- [x] Ist die `revision` im Klon unbekannt (etwa bei flachem Klon) oder gibt es kein Git, sagt `check` das, statt die Belege für aktuell zu erklären.
  - Beleg: test · tests/unit/scripts/diagrams-cli.test.ts („… sagt, wenn es das nicht weiß“) · e80ae4271
- [x] Die Zustände kommen aus `src/shared/interactions/c4/evidence.ts`; es gibt keine zweite Regel dafür.
  - Beleg: commit · `scripts/diagrams/sources.mjs` nutzt `readSourceState` aus `evidence.ts` · e80ae4271
- [x] Die CI prüft die Beispielstory `docs/diagramme/minimap.diagrams.json`.
  - Beleg: test · tests/unit/scripts/diagrams-cli.test.ts prüft `docs/diagramme/minimap.diagrams.json` am Projekt · e80ae4271

## Comments

- 2026-12-24: gebaut in [PR 353](https://github.com/MichaelKayos/Minimap/pull/353). `Entwurf grün` auf e80ae4271 ([Lauf](https://github.com/MichaelKayos/Minimap/actions/runs/51564437484)), darin die betroffenen Unit-Tests und E2E unter Linux. Voller Lauf auf `d64e5d412`: grün bis auf zwei veraltete Erwartungen, danach korrigiert.
- 2026-12-24: `origin/main` eingeholt, `CI grün` auf 692b12359 ([Lauf](https://github.com/MichaelKayos/Minimap/actions/runs/51619233713)): Unit-Tests, E2E unter Linux, Coverage. `quality:change` ohne neuen Befund auf d71048570.
