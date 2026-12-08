# 133: `publish` und `window-scope` aus `ipc/` herausziehen

**What to build:** 17 flache Dateien und die Ordner `explorer`, `git`, `workflow` und `sessions` importieren `ipc/publish.ts` oder `ipc/window-scope.ts`, während `ipc/routes` sie zurück importiert. Beide Module sind keine IPC-Schicht, sondern das, was der Hauptprozess von einer Seite weiß.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.3. Plan: [Fundament](../specs/fundament.md), Welle 3.

## Entwurf

- Neuer Ordner `src/main/page/` (oder `pages/`) für `publish.ts`, `window-scope.ts`, `window-question.ts` und `page-health.ts`; `ipc/` behält Router, Absenderprüfung und Routen.
- Regel für `eslint-plugin-boundaries`: Funktionen importieren `page/`, nicht `ipc/`.
- Reiner Umzug mit angepassten Importen und gespiegelten Tests; keine Verhaltensänderung.

## Abnahmekriterien

- [ ] Außerhalb von `src/main/ipc/` und `src/main/app/` importiert nichts aus `src/main/ipc/` (Lint mit Test).
- [ ] Die gespiegelten Tests liegen unter `tests/unit/main/page/`.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.3.
