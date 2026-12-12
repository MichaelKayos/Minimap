# 88: CI: auch die E2E-Stufen `real`, `sprache` und `englisch`

**What to build:** `.github/workflows/electron-e2e.yml` führt nur `npm run screenshots` aus, also die Stufe `fake`. Die Stufen `real`, `sprache` und `englisch` laufen nur lokal.

**Type:** task

**Status:** needs-triage

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt G. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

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
