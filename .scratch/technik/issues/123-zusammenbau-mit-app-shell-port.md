# 123: Zusammenbau mit `AppShell`-Port: testbar und mit einem Abbau

**What to build:** `app/compose.ts` importiert fünf Objekte von Electron, gibt nichts zurück und hat keinen Test; `routeAll` verwirft den `Disposable` jeder Route. Der Zusammenbau bekommt die Hülle als Port, gibt einen Abbau zurück und läuft in einem Test ohne Electron.

**Type:** task

**Blocked by:** 118, 120

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.3. Plan: [Fundament](../specs/fundament.md), Welle 3.

## Entwurf

- `compose(parts, shell): Disposable`. `AppShell` in `src/main/ports/`: eine Instanz je Profil, Pfade und App-Angaben, „bereit“, zweiter Start, IPC (`RouterIpc`), Rechte, Lebenszyklus-Ereignisse, Thema. Umsetzung in `src/main/adapters/electron/`.
- `ipc/routes/all.ts:32-45` sammelt die `Disposable` der Routen und gibt sie zurück.
- Ein Vitest-Fall baut mit Fakes zusammen, prüft die Reihenfolge des Starts und dass der Abbau alle Handler, Wächter und Zeitgeber entfernt.
- Vorbild: der `Component`-Baum bei Obsidian (Review 5.2, O4): Was etwas anlegt, gibt es beim Abbau frei.

## Abnahmekriterien

- [ ] `src/main/app/compose.ts` importiert `electron` nicht mehr.
- [ ] Ein Unit-Test baut den Hauptprozess mit Fakes zusammen und wieder ab; danach ist kein Handler mehr angemeldet.
- [ ] `compose.ts` hat keine fallow-Befunde und mehr als 80 % Abdeckung.
- [ ] E2E-Stufe `fake` ist grün.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.3.
