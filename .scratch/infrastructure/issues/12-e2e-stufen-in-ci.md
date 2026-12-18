---
stage: build
---

# 12: CI: auch die E2E-Stufen `real`, `sprache` und `englisch`

**Früher:** `technik/88`

**What to build:** `.github/workflows/electron-e2e.yml` führt nur `npm run screenshots` aus, also die Stufe `fake`. Die Stufen `real`, `sprache` und `englisch` laufen nur lokal.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt G. Plan: [Tauri-Bereitschaft](../../architecture/specs/tauri-readiness.md).

## Entwurf

- Den Schritt auf alle Stufen erweitern oder einen zweiten Schritt ergänzen; die Screenshots für die README weiter als Artefakt hochladen.
- Zeitgrenze des Jobs (15 Minuten) prüfen.

## Dateien

- `.github/workflows/electron-e2e.yml`
- `tests/e2e/run.mjs`

## Risiken

- Lokal nicht prüfbar: Der erste Lauf in CI zeigt, ob es stimmt.

## Abnahmekriterien

- [ ] Ein Lauf des Workflows zeigt alle vier Stufen grün auf macOS und Windows; der Link steht unter „Comments“.

## Comments

- 2026-12-12, Welle 0, Basis `47ca5910c`. 1. Zusätzliche Electron-Stufen real, sprache und englisch je System genau einmal mit eigenem Testprofil ausführen. 2. Fake-Shards und Screenshots beibehalten, keine Freigabe ohne nachgewiesenen CI-Lauf.

- 2026-12-12, Gebaut in Welle 4, Prüfung am Ende. `be4229d23`. Nach den Fake-Shards laufen real, sprache und englisch je System. Der statische Test schlug vor der Anpassung fehl und bestand danach. Die Ausführung auf GitHub und der Lauf-Link bleiben offen, da der Zweig lokal bleibt.

- 2026-12-12, Integrierter Stand `46a3b850a` unter Windows x64. `npm run check` mit `MINIMAP_TEST_WORKERS=3` bestanden, 773 Dateien, 9.083 Tests bestanden und 36 übersprungen. Typprüfung, Lint, Build, Einstiegsbudget und gemessene Qualität grün. `npm run quality:change -- --base 47ca5910c` bestanden, keine neue Komplexität, Duplikate oder toter Code.
