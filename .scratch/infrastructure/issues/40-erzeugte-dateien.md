---
stage: verify
---

# 40: Feste Orte für erzeugte Dateien

**What to build:** Jede erzeugte Datei hat einen festen Ort, alte Ausgaben lassen sich gezielt löschen, und Git und die Prüfwerkzeuge lassen dieselben Ordner aus.

**Type:** task

**Status:** claimed

## Befund

- Für umgeleitete Protokolle gab es keinen Ort. Sie lagen in der Wurzel, neben den Worktrees und im Temp-Ordner des Systems; `*.log` in `.gitignore` verbarg sie.
- Jeder E2E-Lauf legte einen Ordner unter `artifacts/e2e/` an, keiner wurde gelöscht.
- `dist/` mischte Pakete mit Code-Dokumentation, Metriken und einmaligen Bauten.
- oxlint, oxfmt, ESLint und Stryker ließen verschiedene Ordner aus.

## Abnahmekriterien

- [x] `ENVIRONMENT.md` nennt jeden Ort erzeugter Dateien, und `AGENTS.md` sagt Agenten, wohin Protokolle und Zwischenergebnisse gehören.
  - Beleg: Abschnitt „Erzeugte Dateien“ in `ENVIRONMENT.md`, Konvention in `AGENTS.md`, `tests/lint/erzeugte-dateien.test.ts`
- [x] Code-Dokumentation und Metriken entstehen unter `artifacts/`, auch in der CI; in `dist/` entstehen nur Pakete.
  - Beleg: CI-Lauf 51847698033 lädt das Artefakt `code-doku` hoch; `npm run metriken` schrieb nach `artifacts/metriken/`. Der Workflow der Metriken lief mit dem neuen Pfad noch nicht.
- [x] Ein E2E-Lauf behält die letzten 10 Läufe. Ein Lauf unter einem Tag bleibt immer.
  - Beleg: `tests/unit/scripts/generated-files.test.ts`
- [x] `npm run clean` zeigt Größe und Alter und löscht erst mit `-- --apply`, und dann nur Altes unter `artifacts/`.
  - Beleg: von Hand mit gealterten Einträgen in `artifacts/logs/` und `artifacts/tmp/`: Anzeige ohne Löschen, mit `--apply` nur die alten weg
- [x] Ein verirrtes Protokoll steht in `git status`, und ein Test verhindert, dass eines ins Repository kommt.
  - Beleg: `verirrt.log` in der Wurzel erschien in `git status`; `tests/lint/erzeugte-dateien.test.ts`
- [x] Ein Test hält Git, oxlint, oxfmt, ESLint, Stryker und `ENVIRONMENT.md` gleich.
  - Beleg: `tests/lint/erzeugte-dateien.test.ts`

## Comments

- 2026-12-25: `out*`, `coverage/`, `reports/` und die Zwischenspeicher bleiben, wo sie sind: Sie stehen in CI, Paketbau und Tests fest, und ein Umzug träfe die großen Umbauten.
- 2026-12-25: Auf `af67d435c`: `Entwurf grün`, `check:push` und `quality:change` ohne Befund. `check:fast -- origin/main` bestanden. Ein erster, überholter Durchgang lief versehentlich gleichzeitig und scheiterte mit 2 von 38303 Tests an Zeitgrenzen (`ProductStudio.test.ts`, `mcp-server-mode.platform.test.ts`); einzeln wiederholt bestanden beide Dateien.
- 2026-12-25: Auf `5d905c965` war „Coverage und fallow (Linux)“ rot ([Lauf](https://github.com/MichaelKayos/Minimap/actions/runs/51850924920/job/160308300177)): `scripts/dev/clean.mjs:22 bytes`, „1 Funktionen über einer Schwelle, Deckel 0“. Die Funktion liegt jetzt als `sizeOf` mit Tests in `scripts/lib/generated-files.mjs`.
