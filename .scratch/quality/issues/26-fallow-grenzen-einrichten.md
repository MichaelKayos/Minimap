---
stage: verify
---

# 26: fallow: Grenzen der Architektur einrichten

**Früher:** `codebase-quality/63`

**What to build:** `fallow list --boundaries` meldet „not configured“. Zonen für `shared`, `ports`, `adapters`, `app`, `ipc`, die Funktionen des Hauptprozesses und die Schichten der Oberfläche prüfen die Architektur in einem Zehntel der Zeit von ESLint und schließen, was `eslint-plugin-boundaries` offen lässt.

**Type:** task

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 6.1. Plan: [Fundament](../../architecture/specs/fundament.md), Welle 1.

## Entwurf

- Zonen und erlaubte Richtungen aus `docs/review/spec.md`, Abschnitt 2.1, in `.fallowrc.jsonc`. Erst mit `fallow guard <datei>` und `fallow architecture --boundaries` ansehen, was die Regeln heute melden.
- Was ESLint schon prüft, doppelt fallow nicht zwingend; Ziel sind die Lücken: das Element `main` (51 flache Dateien und die Funktionsordner sind unbeschränkt) und die Oberfläche (heute ein einziges Element).
- Heutige Verstöße: entweder beheben oder mit Begründung in der Konfiguration ausnehmen; keine `fallow-ignore`-Kommentare im Code (Spezifikation des Bereichs).
- Überschneidung mit dem Ticket „Grenze für `main`“ in diesem Bereich: dort ESLint, hier fallow. Eine der beiden Stellen ist die maßgebliche; die Wahl steht unter `## Comments`.

## Abnahmekriterien

- [x] `fallow list --boundaries` zeigt die Zonen mit Dateizahlen.
- [x] `fallow architecture --boundaries` läuft in `npm run check` und ist grün.
- [x] Ein absichtlicher Verstoß (eine Datei unter `src/shared` importiert aus `src/main`) lässt den Lauf scheitern (geprüft, danach entfernt).
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 6.1.
- 2026-12-09, umgesetzt in `.fallowrc.jsonc` (Abschnitt `boundaries`) und `scripts/quality.mjs` (vierter, blockierender Schritt `fallow architecture --boundaries`). `npm run check` grün (mit `VITEST_MAX_WORKERS=2`), `npm run quality:change -- --base feature/fundament` ohne Befund. Windows, macOS, CI und E2E nicht geprüft.
- Wahl zwischen fallow und ESLint: Die Richtungen zwischen den Zonen und die Schichten der Oberfläche sind bei fallow maßgeblich (ganzer Importgraph, Zonen für `main` und die Oberfläche). Die Regeln aus `30` (Adapter nur als Typ, `node:fs` und `node:child_process` nur in Adaptern und `app/`) bleiben bei ESLint, weil die Ratsche in `eslint-suppressions.json` pro Datei und Zeile zählt, was eine Zonenliste nicht kann. Darum darf die Zone `main` in fallow Adapter importieren (23 Importzeilen heute); das steht so in der Konfiguration und ist keine Freigabe. Die bestehenden ESLint-Regeln (shared, ports, adapters, node-pty, electron) bleiben unverändert; fallow doppelt sie für shared, ports und adapters.
- Zonen: `shared` (102 Dateien), `ports` (12), `adapters` (42), `ipc` (20), `app` (7, einschließlich `src/main/index.ts`), `main-mit-ipc` (24), `main` (56), `preload` (1), `renderer-app` (2), `renderer-stores` (11), `renderer-components` (228, mit `canvas`, `preview`, `search`), `renderer-shell` (3: `index.html`, `App.vue`, `main.ts`), `renderer` (63 flache Hilfsdateien). Tests unter `tests/` liegen in keiner Zone.
- Abweichung vom Entwurf: Die Zonen der Funktionen (`features/*`) gibt es noch nicht (der Ordnerumzug steht aus); die Funktionsordner des Hauptprozesses (`sessions/`, `workflow/` …) liegen in `main`. Die Ausnahme für heutige Verstöße ist eine eigene Zone `main-mit-ipc` mit den 24 Dateien, die `src/main/ipc/` importieren (32 Importzeilen). fallow kennt keine Ausnahme je Datei und Regel; die Zone ersetzt sie und ist die Ratsche: neue Dateien in `main` dürfen `ipc` nicht importieren, die Liste darf nur schrumpfen (Welle 3, Zusammenbau). Eine Datei in der Liste kann weiter beliebig viele `ipc`-Importe haben. Keine `fallow-ignore`-Kommentare.
- Heutige Verstöße ohne Ausnahme behoben: die Oberfläche ist so geschnitten, dass die 16 Treffer der ersten Fassung (`App.vue` zu Komponenten, flache Dateien zu Speichern, `app/shortcut.ts` zu `shortcuts.ts`) erlaubte Richtungen sind (`renderer-shell`, `renderer` darf Speicher importieren, `renderer-app` darf `renderer` importieren). Ein Speicher darf keine Komponente importieren und der API-Zugang keinen Speicher; beides gilt heute schon.
- Grenzen des Prüfers: Die Funktionsregel „importiert nur `index.ts` einer anderen Funktion“ und „nur `app/` kennt `process.platform`“ bleiben bei ESLint beziehungsweise offen. `fallow dead-code` meldet Zonenverstöße ebenfalls (Tipp von fallow: eine künftige Hauptversion nimmt sie dort heraus); der eigene Schritt in `scripts/quality.mjs` bleibt dann bestehen. Mit dem absichtlichen Verstoß (`src/shared/tmp63/x.ts` importiert `src/main/app/compose.ts`) endeten `npm run quality` und `fallow architecture --boundaries` mit Exit 1; die Datei ist entfernt.
