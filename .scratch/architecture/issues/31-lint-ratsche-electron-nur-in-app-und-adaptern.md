---
stage: verify
---
# 31: Lint-Ratsche: `electron` nur in `app/` und `adapters/electron/`

**Früher:** `technik/65`

**What to build:** Eine ESLint-Regel erlaubt den Import von `electron` im Hauptprozess nur unter `src/main/app/**` und `src/main/adapters/electron/**`. Die Dateien, die es heute anders halten, stehen als Ausnahmen in `eslint-suppressions.json`; die Liste schrumpft mit jedem weiteren Ticket.

**Type:** task

**Blocked by:** 18, 19, 34

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt B2. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- `no-restricted-imports` für `electron` in `src/main/**`, ohne `app/**`, `adapters/electron/**` und Tests.
- Die Ausnahmen werden erzeugt, nicht von Hand geschrieben; der Befehl dazu steht in `docs/` neben den übrigen Lint-Hinweisen.
- Dateien, die `electron` nur für Typen importieren und nach Ticket 32 und 34 schon frei sind, stehen nicht in der Liste.

## Dateien

- `eslint.config.js`
- `eslint-suppressions.json`
- `tests/lint/grenzen.test.ts`

## Risiken

- `testarchitektur/55` (ready-for-human) beschreibt die geprüften Grenzen; dieses Ticket erweitert sie.

## Abnahmekriterien

- [x] Ein neuer Import von `electron` in einer Datei außerhalb der erlaubten Ordner scheitert im Lint, mit Test.
- [x] Die Zahl der Ausnahmen steht unter „Comments“.
- [x] `npm run check` grün.

## Comments

- **Ausnahmen: 33 Dateien** in `eslint-suppressions.json`, je ein Verstoß gegen `no-restricted-imports` (Stand nach 32, architecture/33 und architecture/34 auf diesem Zweig). Darunter keine der Dateien, die 66, 67 und 68 frei gemacht haben (`ipc/publish.ts`, `ipc/window-scope.ts`, `window-question.ts`, `stop-question.ts`, `leave.ts`, die sechs Wächter, `ipc/routes/workflow.ts`); ein Test in `tests/lint/grenzen.test.ts` hält das fest.
- Neu erzeugen, nicht von Hand schreiben (die beiden Optionen gehen nicht in einem Aufruf):
  `npx eslint . --suppress-rule no-restricted-imports --pass-on-unpruned-suppressions` und danach `npx eslint . --prune-suppressions`. Nur, wenn ESLint sonst nichts unter `no-restricted-imports` meldet, denn der erste Befehl nimmt jeden Verstoß gegen die Regel auf.
- Wo der Befehl steht: im Kopf von `eslint.config.js` (dort standen die Lint-Hinweise schon) und in `docs/review/spec.md`, Abschnitt 5, bei der Regel zur Ausnahmeliste. Eine eigene Seite mit Lint-Hinweisen gibt es in `docs/` nicht.
- Umsetzung: Weil je Datei nur ein Eintrag für `no-restricted-imports` gilt, stehen drei neue Blöcke für `src/main` ohne Tests (allgemein, `adapters/platform`, `adapters/claude-data`); jeder wiederholt die Einschränkungen seines Ordners und nimmt `electron` und `electron/*` dazu. Der Block für Board und Einrichtung nimmt `electron` ebenfalls auf. Gesperrt sind auch reine Typ-Importe.
- Die vorhandenen Fälle in `grenzen.test.ts` für `ipcMain` und `app.getPath` erwarten jetzt zusätzlich den Befund zu `electron` (sie prüfen ohne Ausnahmeliste); `findings` sortiert die Befunde nach Regel.
- Der Typtest aus 32 (`src/main/app/page.test.ts`) liegt in `app/`; Tests sind von der Regel ohnehin ausgenommen.
