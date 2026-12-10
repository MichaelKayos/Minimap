---
stage: verify
---
# 77: Die Ordner des Hauptprozesses als Funktionen mit Einstiegsdatei

**What to build:** Die Ordner des Hauptprozesses als Funktionen mit Einstiegsdatei.

**Type:** task

**Blocked by:** [codebase-quality/75](75-ein-besitzer-je-grenze.md), [technik/169](../../technik/issues/169-electron-aus-der-huelle.md)

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 2.8, Größe M, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 5.2. **Was:** Jeder Ordner unter `src/main` (außer `app`, `ports`, `adapters`, `ipc`, `page`) ist eine Funktion mit einer Einstiegsdatei; andere Ordner importieren nur diese. Die zwei Zyklen (`windows` ↔ `quit`; `sessions` → `terminal` → `rename` → `sessions`) werden aufgelöst. Geprüft durch fallow (eine Zone je Ordner) nach Paket 0.4. Kein Umzug nach `features/`: entschieden am 9. Dezember 2026, siehe `technik/135`.

## Abnahmekriterien

- [x] Die Zahl tiefer Importe über Ordnergrenzen (heute etwa 80) ist null oder steht als fallende Liste fest.
- [x] Kein Zyklus zwischen Ordnern; ein Test mit erfundener Datei zeigt, dass die Regel greift.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 2.
- 2026-12-10, umgesetzt auf `pol/codebase-quality-77` (Agent, Abnahme offen):
  - **Zahlen.** Tiefe Importe über Ordnergrenzen unter `src/` (Ziel eine Funktion, Datei nicht ihr Einstieg), neu gezählt: vorher 136 (37 zwischen Funktionen, 2 aus `page`, 24 aus `app`, 73 aus `ipc`), nachher 0. Die Zahl „etwa 80“ des Reviews ließ sich nicht nachstellen (andere Zählweise). Unit-Tests unter `tests/` importieren das Innere weiter (vorher 115, nachher 107); das ist gewollt, siehe unten.
  - **Einstiege.** Jede Funktion hat `src/main/<ordner>/index.ts` und exportiert nur, was andere Ordner heute brauchen (fallow meldet einen ungenutzten Export als toten Code). Ein-Datei-Ordner heißen jetzt selbst `index.ts` (`i18n/language.ts`, `lifecycle/dispose-all.ts`, `rename/rename.ts`). Das bisherige `sessions/index.ts` (Lesemodell) heißt `sessions/sessions.ts`; der Eintrag in `eslint-suppressions.json` zog mit um (gleiche Zahl).
  - **Zyklen.** `windows/window-notice.ts` nach `page/window-notice.ts` (Hinweis an eine Seite; nahm `environment`, `explorer`, `menu`, `quit` die Kante zu `windows`). `quit/leave.ts` nach `windows/leave.ts` (Schließen eines Fensters fragt; damit `quit` → `windows`, nicht mehr umgekehrt). `ListedNow` von `sessions/activity.ts` nach `src/shared/sessions/listed-activity.ts` (reiner Typ; nahm `quit` → `sessions` und `rename` → `sessions`). Kein Kreis mehr zwischen Ordnern; die Ordnung steht in `.fallowrc.main.jsonc`.
  - **Prüfung.** Zweite fallow-Konfiguration `.fallowrc.main.jsonc` (erbt `.fallowrc.jsonc`, nur `boundaries` neu): je Funktion eine Zone mit `publicFiles`, `page` und „assembly“ (app, ipc, `src/main/*.ts`), Regeln als feste Ordnung ohne Kreis, `coverage.requireAllFiles` für neue Ordner. Läuft blockierend in `npm run quality` und nach dem Audit in `npm run quality:change`. Test mit erfundenen Dateien: `tests/lint/ordner-des-hauptprozesses.test.ts` (tiefe Importe, Gegenrichtungen der Kreise, Board/Einrichtung → Explorer, neuer Ordner ohne Zone).
  - **Abweichung vom Plan:** nicht „eine Zone je Ordner“ in `.fallowrc.jsonc`, sondern eine zweite Datei. Grund: `publicFiles` gilt für jede andere Zone, auch für die Spiegelzonen der Unit-Tests (`test-main`); ein Test unter `tests/unit/main/sessions` dürfte dann nicht mehr ins Innere von `sessions`. Ohne Zone (zweite Datei) dürfen Tests alles; ihre Richtungen prüft weiter `.fallowrc.jsonc`. Folge: Ein Import Funktion → app/ipc meldet fallow in beiden Läufen.
  - **ESLint:** `allowedModules.explorer` (Board und Einrichtung ohne Explorer) entfernt, weil die Ordnung in `.fallowrc.main.jsonc` es jetzt prüft; der Fall steht im neuen Lint-Test. Sonst nichts an ESLint (Paket 2.11 nicht vorgezogen).
  - **Grün:** `npm run typecheck`, `npm run lint`, `npx vitest run --project node tests/unit/main tests/unit/shared tests/unit/scripts`, Lint-Tests `ordner-des-hauptprozesses`, `richtungen`, `grenzen`, `unterdrueckungen`, `zustand-auf-modulebene`, `luecken-der-regeln`, `typbasiert`, fallow `dead-code` / `--cycles` / `--boundaries` (beide Konfigurationen), `npm run quality:change -- --base feature/fundament` (keine neuen Befunde), `npm run build`, `npm run budget`. Nicht gelaufen: `npm run check`, E2E.
- 2026-12-10, Abschluss Welle 2: `npm run check` grün (501 Testdateien, 5553 Tests), `npm run test:e2e` grün (alle vier Stufen), Standards- und Spec-Review durch. Die Zonen je Ordner stehen in `.fallowrc.main.jsonc` (zweite Konfiguration); ein Import Funktion → app/ipc wird darum zweimal gemeldet. Frage: genaue Liste je Ordner oder gröbere Schichtung?
