---
stage: verify
---

# 46: `FileWatcher`-Port

**Früher:** `technik/80`

**What to build:** Ein Port `src/main/ports/file-watcher.ts` mit einem chokidar-Adapter ersetzt die fünf direkten Aufrufe von `chokidar.watch`. Der Vertrag benennt, was die Aufrufer wirklich brauchen, damit ein anderer Wächter (Rust `notify`) ihn erfüllen kann.

**Type:** task

**Blocked by:** 34, 37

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

- Zeitabhängige Tests. `testarchitektur/57` und `testarchitektur/59` (wacklige Wächter-Tests) und `testing/85` betreffen dieselben Dateien.
- `explorer/watch.ts` nutzt `raw`-Ereignisse und folgt dem Ordner über die Inode; das Verhalten bei ersetztem Ordner erhalten.

## Abnahmekriterien

- [x] Konformitätssuite für den Adapter in einem Temp-Ordner: anlegen, löschen, umbenennen, atomar ersetzen, fehlender Wurzelordner erscheint, Tiefengrenze, `keep`-Regel.
- [x] `chokidar` wird nur noch im Adapter importiert; eine ESLint-Regel erzwingt das.
- [x] In den fünf Aufrufern gibt es keine eigene Wiederholschleife mehr.
- [x] E2E-Fälle zu Änderungen von außen (Explorer, Board, Vorlagen) laufen unter Linux.
- [x] `npm run check` grün.

## Comments

- Offen: „E2E-Fälle zu Änderungen von außen (Explorer, Board, Vorlagen) laufen unter Linux“ ist nicht geprüft; E2E lief in dieser Sitzung nicht (Vorgabe). Darum bleibt das Ticket in seiner Spalte. Zu beobachten wegen `testarchitektur/18`: Explorer, Board und Vorlagen bei Änderungen von außen, Ordner, die erst später entstehen oder ersetzt werden, und `.minimap/workflow.json`.
- Umsetzung: Port `src/main/ports/file-watcher.ts` (mit `ruleKeeps`, der Auslegung der Regel), Adapter `src/main/adapters/chokidar/file-watcher.ts` mit Konformitätssuite gegen Temp-Ordner, Helfer `src/shared/collect.ts` (+ Test). ESLint (`boundaries`) erlaubt `chokidar` nur unter `src/main/adapters/chokidar`, auch nicht in Tests; Test in `tests/lint/grenzen.test.ts`.
- Wie der Adapter `rescan` erkennt: chokidar 6.0.0 folgt einer Wurzel nicht verlässlich (bei Tiefe 0 meldet ein Wächter nach dem Neuanlegen des Ordners nichts mehr, bei fehlendem Elternordner nur den Vorfahren). Der Adapter prüft die Wurzel (realpath, dev, inode) bei jedem Ereignis an der Wurzel oder außerhalb und sonst alle 2 s; ändert sie sich, beobachtet ein neuer chokidar-Wächter, und nach dessen `ready` kommt `rescan`. Die eine 2-s-Prüfung im Adapter ersetzt die vier Schleifen der Aufrufer. Wurzeln durch einen Verweis beobachtet er über den echten Pfad und meldet die Pfade unter dem genannten.
- Der Adapter meldet `touched` für chokidars Ereignisse und für die rohen (`raw`), gefiltert nach Tiefe und `keep`. Das brauchte der Explorer schon (Datei rasch durch gleichnamigen Ordner ersetzt); die übrigen Aufrufer bekommen dadurch mehr Meldungen als bisher, sammeln sie aber (`collect`) bzw. nehmen in `watch-folder.ts` eine Datei nur auf, wenn sich `dev:ino:size:mtimeMs` geändert hat.
- Ergänzung am Port: `WatchRule.followLinks?: boolean` (Standard `false`), ob Verweise unterhalb der Wurzel verfolgt werden. `watch-folder.ts` (Transkripte, Archiv der Desktop-App) setzt es wie bisher (chokidar folgte dort Verweisen) und folgt ihnen auch im eigenen Durchgang; Explorer, Board und Vorlagen bleiben ohne, wie bisher. Konformitätsfall im Adapter-Test. Für alle Aufrufer gilt `atomic: false`. Ein Vorlagen-Ordner, der selbst ein Verweis ist, wird jetzt beobachtet (vorher nicht); gelesen wird weiter nur, was das Lesen erlaubt.
- `watch-folder.ts`: Erfassen per eigenem Durchgang nach `ready` (vorher die `add`-Ereignisse des ersten Scans); dabei liest es den Ordner zusätzlich zu chokidar, der Start von `watchTranscripts` dauert also etwas länger. Bei `rescan` liest es alles neu und meldet einmal `changed()` (vorher je Datei ein `changed(change)` beim Verschwinden). Die `keep`-Regeln sind etwas weiter als die alten `ignored`-Funktionen (`.json` statt `local_*.json`, `.meta.json` statt `agent-*.meta.json`); `update` prüft weiter genau.
- Explorer: folgt dem Ordner weiter über die Inode beim Lesen. Ließ er sich nicht auflösen, beobachtet er die Stelle `join(Umgebung, Ordner)` statt alle 2 s neu zu lesen. Ein Ordner, der existiert, aber nicht lesbar ist (Rechte), wird nicht mehr alle 2 s neu versucht. Zeigt ein Verweis aus der Umgebung hinaus, beobachtet er dessen Ziel (Tiefe 0, nur Meldungen, gelesen wird nichts).
- Board: Bei fehlendem, unlesbarem oder anderem Basisordner beobachtet es die Stelle `join(Umgebung, Basisordner)`; bei `invalid` und `outside` nichts mehr (vorher Neuversuch alle 2 s). Ein Basisordner, der nur unlesbar war und es nicht mehr ist, kommt erst mit einer Meldung oder beim nächsten Zeigen.
- Vorlagen: Ein Fehler des Wächters wird protokolliert und gemeldet; der Wächter wird nicht mehr nach 2 s neu angehängt (die Wurzelprüfung im Adapter übernimmt Verschwinden und Ersetzen). `WatchTiming.retryMs` entfällt.
- Entprellen unverändert: Explorer und Basisordner sammeln ab der ersten Meldung (50 ms bzw. dynamisch, 120 ms), `workflow.json` und Vorlagen beginnen bei jeder Meldung neu (120 ms), jetzt über `collect(ms, run, { restart })`.
- `npm run check` grün (2026-12-08).
- E2E (Koordination, 2026-12-08): `npm run test:e2e` auf `2cfb3b7` grün, fake 98, real 3, sprache 1, englisch 1; kein Muster aus `testarchitektur/18`.
