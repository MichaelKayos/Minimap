---
stage: verify
---
# 02: workflow.json nach .minimap/ verschieben

**What to build:** Minimap liest und schreibt die geteilte Workflow-Konfiguration nur noch unter `.minimap/workflow.json`; in diesem Repo wird `.scratch/workflow.json` einmal von Hand dorthin verschoben.

**Type:** task

**Status:** claimed

## Abnahmekriterien

- [x] Das Board liest die geteilte Konfiguration aus `.minimap/workflow.json` (relativ zum geöffneten Ordner) und folgt Änderungen von außen wie bisher.
- [x] „Workflow konfigurieren“ und „Im Repository speichern“ schreiben nach `.minimap/workflow.json`; `.scratch/workflow.json` wird nicht mehr gelesen.
- [x] In diesem Repo liegt die Datei unter `.minimap/workflow.json`, `.scratch/workflow.json` ist entfernt.
- [x] `docs/agents/issue-tracker.md` nennt den neuen Pfad.
- [x] Tests für das Lesen und Schreiben der Repo-Konfiguration decken den neuen Pfad ab.

## Comments

Umgesetzt: `REPO_CONFIG_PATH` ist jetzt `.minimap/workflow.json` (unabhängig von `root`); Lesen, Schreiben und Beobachten nutzen nur diesen Pfad, kein Fallback auf `.scratch/workflow.json`. Das Anlegen erzeugt `.minimap/` bei Bedarf. Die Datei dieses Repos wurde per `git mv` verschoben. Pfadangaben in Vertrag, Texten (de, en), Kommentaren und `docs/agents/issue-tracker.md` angepasst.

Geprüft: `npm run typecheck`, `npm run lint` und `npm test` laufen durch (1435 bestanden, 14 übersprungen). Neuer Test: die alte Datei unter `.scratch/` wird nicht gelesen, Anlegen schreibt nach `.minimap/` auch bei anderem `root`. Der Test zum Verweis nach draußen (Symlink/Junction) nutzt jetzt `.minimap`.

Nicht geprüft: Die e2e-Tests (`tests/e2e/minimap.e2e.mjs`) sind auf den neuen Pfad umgestellt, aber nicht ausgeführt. Die Oberfläche wurde nicht von Hand ausprobiert.
