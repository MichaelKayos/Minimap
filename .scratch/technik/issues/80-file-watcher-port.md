# 80: `FileWatcher`-Port

**What to build:** Ein Port `src/main/ports/file-watcher.ts` mit einem chokidar-Adapter ersetzt die fünf direkten Aufrufe von `chokidar.watch`. Der Vertrag benennt, was die Aufrufer wirklich brauchen, damit ein anderer Wächter (Rust `notify`) ihn erfüllen kann.

**Type:** task

**Blocked by:** 68, 71

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt D7. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- `type WatchEvent = { kind: 'touched'; path: string } | { kind: 'ready' } | { kind: 'rescan' } | { kind: 'error'; message: string }`.
- `interface WatchRule { depth: 0 | 1 | 2 | 3; keep?: { depth: number; name?: string; suffix?: string }[] }`: Regeln als Daten, keine Funktion.
- `interface FileWatcher { watch(root, rule, on): { close(): void } }`.
- `rescan` kommt, wenn der Wurzelordner erscheint, verschwindet oder ersetzt wird. Das ersetzt die vier eigenen Wiederholschleifen im 2-s-Takt.
- Kein Entprellen im Port: ein gemeinsamer Helfer `collect(ms)` in `src/shared`.
- Aufrufer: `adapters/claude-data/watch-folder.ts:39`, `explorer/watch.ts:71`, `workflow/watch.ts:84` und `:121`, `workflow/templates.ts:280`. Kein Aufrufer verlässt sich auf das Zusammenfassen atomarer Schreibvorgänge durch chokidar; alle lesen nach dem Ereignis neu.
- `watch-folder.ts` nutzt heute die anfänglichen `add`-Ereignisse mit `stats`: künftig ein eigener Durchlauf nach `ready`.

## Dateien

- `src/main/ports/file-watcher.ts` (neu), Adapter unter `src/main/adapters/` (+ Test)
- die fünf Aufrufer und ihre Tests

## Risiken

- Zeitabhängige Tests. `dateien/21` und `integrationen/03` (wacklige Wächter-Tests) und `codebase-quality/42` betreffen dieselben Dateien.
- `explorer/watch.ts` nutzt `raw`-Ereignisse und folgt dem Ordner über die Inode; das Verhalten bei ersetztem Ordner erhalten.

## Abnahmekriterien

- [ ] Konformitätssuite für den Adapter in einem Temp-Ordner: anlegen, löschen, umbenennen, atomar ersetzen, fehlender Wurzelordner erscheint, Tiefengrenze, `keep`-Regel.
- [ ] `chokidar` wird nur noch im Adapter importiert; eine ESLint-Regel erzwingt das.
- [ ] In den fünf Aufrufern gibt es keine eigene Wiederholschleife mehr.
- [ ] E2E-Fälle zu Änderungen von außen (Explorer, Board, Vorlagen) laufen unter Linux.
- [ ] `npm run check` grün.

## Comments
