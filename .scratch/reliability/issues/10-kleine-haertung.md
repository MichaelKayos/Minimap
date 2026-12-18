---
stage: verify
---

# 10: Kleine Härtung: `publish`, synchrones `stat`, Zuhörer des Boards

**Früher:** `technik/165`

**What to build:** Kleine Härtung: `publish`, synchrones `stat`, Zuhörer des Boards.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 1.8. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 3.7. **Was:** `publish` prüft selbst, ob die Seite noch lebt; die Prüfungen an den Aufrufstellen entfallen. `isFolderNow` wird asynchron; „fehlt“ wird nachgereicht. Die Zuhörer aus `routeWorkflow` entstehen im Zusammenbau und werden freigegeben; die offene Ablehnung bekommt ein `catch`.

## Abnahmekriterien

- [x] Je Punkt ein Test; `grep` nach `statSync` in `src/main` außerhalb der Adapter ist leer bis auf begründete Stellen (Protokoll, App-Daten).

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 1.
- 2026-12-09, umgesetzt (Branch `pol/technik-165`), Kriterien nicht abgehakt, zur Prüfung:
  - `publish` (`src/main/page/publish.ts`) prüft `isDestroyed()` selbst; die Prüfungen an elf Aufrufstellen entfielen (setup, workflow, window, new-session, context-menu, terminals, start-terminal, session-menu, branch-watch, sessions/index). Bewusst geblieben: Prüfungen, die mehr schützen als das Senden (z. B. `showWorkflow` in `publishConfigTo`, Stand `sent` im Wächter des Boards, Rechnen vor dem Senden). Tests: `tests/unit/main/page/publish.test.ts` (zerstörte Seite, Zerstörung nach `await`).
  - `isFolderNow` ist asynchron (`stat` aus `node:fs/promises`). Die Liste der Startseite entsteht weiter ohne Warten; „fehlt“ wird nachgereicht: `refreshMissing()` prüft die Ordner und meldet die Liste neu, wenn sich ein Hinweis ändert; die Anfrage `environments.recent` stößt es an. Test: `open-environment.test.ts` („fehlt“ kommt nach).
  - Zuhörer des Boards: `followWorkflow` (`ipc/routes/workflow.ts`) legt sie an, `compose.ts` übernimmt sie mit `own()`; `onRepoConfigChange` und `onTemplatesChange` geben ein `Disposable` zurück. Die offene Ablehnung beim Lesen der Konfiguration hat ein `catch` mit Protokoll. Tests: `workflow.test.ts` (Zuhörer nicht in den Routen, Freigabe, Protokoll) und `watch.test.ts` (nach `dispose` keine Meldung).
  - Befehl `grep -rn statSync src/main | grep -v "^src/main/adapters/"`; Ergebnis: nur `src/main/diagnostics/logger.ts` (Größe der Protokolldatei beim Anlegen, synchron gewollt: das Protokoll muss vor allem anderen und im Absturz schreiben). Die App-Daten (`adapters/app-data`) liegen unter `adapters/`.
  - Geprüft: `npm run check:fast`, gezielte vitest-Läufe, `npm run quality:change -- --base feature/fundament` (keine neuen Befunde). Kein `npm run check` wegen des Speichers.
- 2026-12-10, Abschluss Welle 1: `npm run check` grün (488 Testdateien, 5431 Tests), `npm run quality:change -- --base origin/feature/new-areas-codebase-quality-session-templates` ohne neuen Befund, `npm run test:e2e` grün (alle vier Stufen), CI auf PR 20 (Stand `82069c59`) grün unter Windows und macOS ([Prüfungen](https://github.com/MichaelKayos/Minimap/actions/runs/48430841464), [Electron E2E](https://github.com/MichaelKayos/Minimap/actions/runs/48430841478); unter macOS im zweiten Lauf, der erste scheiterte am Wackelfall aus terminal/31). Alle Kriterien abgehakt, in die Prüfspalte.
