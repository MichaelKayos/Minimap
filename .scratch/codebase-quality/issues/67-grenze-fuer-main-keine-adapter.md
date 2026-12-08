# 67: Grenze für `main`: keine Adapter, kein `node:fs` außerhalb der Adapter

**What to build:** Für `eslint-plugin-boundaries` sind die 51 flachen Dateien in `src/main/` und die Funktionsordner das unbeschränkte Element `main`. 21 von ihnen importieren Adapter direkt, 15 `node:fs`. Eine Regel mit Ratsche hält den Stand fest und lässt ihn nur schrumpfen.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.3. Plan: [Fundament](../../technik/specs/fundament.md), Welle 1.

## Entwurf

- Neue Regel: `main` importiert aus `adapters` nur Typen. Heutige Verstöße (21 Dateien, 33 Importzeilen) in `eslint-suppressions.json`.
- `node:fs`, `node:fs/promises` und `node:child_process` nur unter `src/main/adapters/**` und `src/main/app/**`; heutige Verstöße in die Liste. Die Regel aus `technik/57` und `technik/71` für `workflow/` und `setup/` geht darin auf.
- Die fünf ruhenden Regeln für `src/main/features/*` bleiben, bis die Entscheidung zum Ordnerumzug steht.
- Die Tickets zum Datei-Port (Welle 2) und zum Zusammenbau (Welle 3) räumen die Liste ab; dieses Ticket behebt nichts.

## Abnahmekriterien

- [ ] Ein neuer Import eines Adapters aus einer Datei in `src/main/workflow/` lässt `npm run lint` scheitern (Test in `tests/lint/grenzen.test.ts`).
- [ ] Ein neuer Import von `node:fs` aus `src/main/sessions/` lässt `npm run lint` scheitern (Test).
- [ ] Die Zahl der neuen Unterdrückungen steht unter `## Comments`.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.3.
