# 165: Kleine Härtung: `publish`, synchrones `stat`, Zuhörer des Boards

**What to build:** Kleine Härtung: `publish`, synchrones `stat`, Zuhörer des Boards.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 1.8. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 3.7. **Was:** `publish` prüft selbst, ob die Seite noch lebt; die Prüfungen an den Aufrufstellen entfallen. `isFolderNow` wird asynchron; „fehlt“ wird nachgereicht. Die Zuhörer aus `routeWorkflow` entstehen im Zusammenbau und werden freigegeben; die offene Ablehnung bekommt ein `catch`.

## Abnahmekriterien

- [ ] Je Punkt ein Test; `grep` nach `statSync` in `src/main` außerhalb der Adapter ist leer bis auf begründete Stellen (Protokoll, App-Daten).

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 1.
