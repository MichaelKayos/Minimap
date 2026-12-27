---
stage: verify
---
# 01: Wächter-Port: kein Dauer-Polling, `rescan` bei verlorenen Ereignissen

**Früher:** `technik/121`

**What to build:** Jeder `watch()` startet seit `architecture/46` einen eigenen Zeitgeber, der alle 2 s `realpath` und `stat` ruft. Der Explorer öffnet je gezeigtem Ordner einen Wächter (Grenze 10 000): Die App fragt im Leerlauf ständig das Dateisystem. Verlorene Ereignisse meldet der Port nicht, und nach einem Fehler hängt nichts neu an.

**Type:** task

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.5. Plan: [Fundament](../../architecture/specs/fundament.md), Welle 2.

## Entwurf

- `src/main/adapters/chokidar/file-watcher.ts:131`: Zeitgeber ohne Bedingung. Bei `f29752e` liefen solche Zeitgeber nur im Fehlerzustand. Nur prüfen, solange die Wurzel fehlt oder ein Fehler anliegt, oder ein gemeinsamer Zeitgeber für alle Wächter.
- `rescan` heißt künftig „Ereignisse können verloren sein“ (`ports/file-watcher.ts:21-24` kennt nur den Wechsel der Wurzel). Der Adapter meldet es bei `error` und bei einem rohen Ereignis ohne Dateinamen (`:94-96`, heute verworfen). Das passt auf die Rescan-Kennung von `notify`.
- Nach `error` hängt der Adapter neu an; der Explorer protokolliert heute nur (`explorer/watch.ts:81-83`).
- Der Explorer beobachtet `join(umgebung, ordner)` und verfolgt den Inode nicht mehr selbst (`explorer/watch.ts:66,70`). Das Board beobachtet den lokalen Vorlagenordner je Fenster: einmal je Prozess reicht.
- `watch-folder.ts:99` verwirft seinen Griff: aufbewahren und beim Abbau schließen.
- Drei Abfrage-Schleifen mit 500 ms außerhalb des Ports (`preview-watch.ts`, `canvas-watch.ts`, `git/branch-watch.ts`): hinter den Port oder am Ort begründen.
- Die Konformität des Wächters ist fest mit chokidar verdrahtet: nach einer Fabrik parametrisieren.

## Abnahmekriterien

- [x] Test mit falschen Zeitgebern: Ein Wächter auf einen vorhandenen Ordner ruft im Leerlauf über 10 s kein `stat` und kein `realpath`.
- [x] Test: Ein Fehler des Wächters führt zu `rescan` und zu einem neuen Anhängen.
- [x] Der Explorer hält keinen eigenen Inode-Vergleich mehr.
- [x] Die Konformitätssuite nimmt eine Fabrik.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.5.
- 2026-12-09, umgesetzt (Agent). Was geschah und wo es vom Entwurf abweicht:
  - Adapter (`adapters/chokidar/file-watcher.ts`): kein `setInterval` mehr. Ein einmaliger Zeitgeber sieht nur nach, solange die Wurzel fehlt oder nach einem `error`; nach `error` hängt der Adapter nach `checkMs` neu an (nicht sofort, damit ein bleibender Fehler nicht im Kreis läuft), der neue Wächter meldet `rescan`. Ein rohes Ereignis ohne Namen meldet `rescan` und sieht nach der Wurzel. Neu: Ein rohes Ereignis am beobachteten Ordner mit seinem eigenen Namen (so meldet Linux, wenn ein anderer Ordner an seine Stelle umbenannt wird) lässt nach der Wurzel sehen; ohne das fiel der neue Konformitätsfall dazu durch (geprüft, indem die Zeile abgeschaltet wurde). Entschieden für „nur im Fehlerzustand“, nicht für den gemeinsamen Zeitgeber: Der fragte weiter je Wächter das Dateisystem ab.
  - Port (`ports/file-watcher.ts`): `rescan` heißt jetzt „Ereignisse können verloren sein“ (Wurzel gewechselt, nach Fehler neu angehängt, Ereignis ohne Namen), `error` sagt das neue Anhängen zu, `watch` sagt zu, im Leerlauf nicht zu fragen.
  - Bekannte Grenze, im Port vermerkt: Zeigt ein Verweis auf dem Weg zur Wurzel woanders hin, ohne dass sich an der Wurzel etwas tut, merkt der Adapter das nicht mehr (früher fand es der 2-s-Zeitgeber). Der Explorer fängt das ab: Meldet der Wächter eines gezeigten Ordners eine Änderung am Eintrag eines gezeigten Ordners darunter (oder eines Ordners auf dem Weg dorthin), hängt dessen Wächter neu an (`FolderView.reattach`) und liest neu. Ein Verweis auf die Umgebung selbst oder auf einen Ordner, dessen Elternordner nicht gezeigt ist, bleibt bis zum nächsten Ereignis auf dem alten Ziel; das Board beobachtet den aufgelösten Basisordner, dort stellt sich die Frage nicht.
  - Explorer (`explorer/watch.ts`): beobachtet `join(umgebung, ordner)` vom Anlegen an; `follow`, `watchedKey` und der Aufruf von `statOfEntry` sind weg. `resolveFolder` beim Lesen bleibt (entscheidet, ob Einträge gelesen werden).
  - Board (`workflow/watch.ts`): Der lokale Vorlagenordner hat einen Wächter je Prozess und Ordner, gezählt nach Fenstern; er endet mit dem letzten Fenster. Die Repo-Vorlagen bleiben je Fenster.
  - `watch-folder.ts`: behält den Griff, `watchFolder` liefert ihn (`Promise<FileWatch>`); nach `close()` liest und meldet es nichts mehr. Ein Abbau fehlte bisher ganz: `TranscriptIndex` und `DesktopArchive` (Port `claude-data`) haben dafür `close()` bekommen. Die App ruft es nicht, sie beobachtet, solange sie läuft (`sessions/index.ts` unverändert).
  - Die drei 500-ms-Schleifen (`preview-watch.ts`, `canvas-watch.ts`, `git/branch-watch.ts`) bleiben und sind am Ort begründet (Kopfkommentar): Verweise auf dem Weg, eigenes Schreiben, verstreute Dateiknoten, `.git` in jedem Ordner darüber und als Datei mit Ziel anderswo. Sie laufen nur, solange Vorschau, Canvas oder Fenster offen sind.
  - Konformität: Fälle nach `tests/file-watcher/conformance.ts` als `fileWatcherConformance(name, fabrik)`, wie bei der PTY-Suite; `tests/unit/main/adapters/chokidar/file-watcher.test.ts` ruft sie mit `chokidarFileWatcher({ checkMs: 100 })`. Zwei neue Fälle: ein Ordner wird an die Stelle der Wurzel umbenannt; eine Datei als Wurzel wird atomar ersetzt und danach weiter gemeldet. Die Fälle laufen weiter gegen echte Ordner mit echter Zeit (wie bisher).
  - Neue deterministische Tests in `tests/unit/main/adapters/chokidar/file-watcher-timers.test.ts`: chokidar und `realpath`/`stat` nachgebaut, falsche Zeitgeber; 10 s Leerlauf ohne `stat`/`realpath` und ohne offenen Zeitgeber, Nachsehen nur bei fehlender Wurzel, Fehler → `error`, neues Anhängen nach `checkMs`, `rescan`; rohes Ereignis ohne Namen → `rescan`; nach `close` nichts mehr.
  - Prüfung: `VITEST_MAX_WORKERS=1 npm run check` grün (437 Testdateien, 4764 Tests, 15 übersprungen). `npm run quality:change -- --base feature/fundament`: Exit 0, tote Stellen 0, Duplikate 0; eine Komplexitätswarnung zu `check` in `explorer/canvas-watch.ts:105` (zyklomatisch 10, CRAP geschätzt 31,6). Die Funktion ist unverändert; die Datei steht nur wegen des neuen Kopfkommentars im Umfang des Audits. Ein neuer Befund aus dieser Änderung ist es nicht.
  - Nur unter Linux geprüft. Nicht geprüft: Windows und macOS (Verhalten von `fs.watch` beim Ersetzen der Wurzel und bei Ereignissen ohne Namen), E2E und die gestartete App.
- 2026-12-09, Review: hält. Im Adapter kein `setInterval` mehr; ein einmaliger Zeitgeber nur bei fehlender Wurzel oder nach `error`. In Adapter, `claude-data`, Explorer, Board und Git sonst kein `setInterval`/`usePolling`; die drei 500-ms-Schleifen (`preview-watch.ts`, `canvas-watch.ts`, `git/branch-watch.ts`) sind im Kopfkommentar begründet und laufen nur, solange Vorschau, Canvas oder Fenster offen sind. `error` → `failed` → neues Anhängen nach `checkMs` → `rescan`; ein rohes Ereignis ohne Namen meldet `rescan`. Die Aufrufer lesen bei `rescan` alles neu (`watchFolder` mit vollem Durchgang, Explorer `schedule`, Board `changedOn`). Der Explorer hat keinen Inode-Vergleich mehr (`follow`, `watchedKey`, `statOfEntry` weg) und hängt über `reattach` neu an, wenn sich der Eintrag eines gezeigten Ordners oder eines darüber ändert. Die bekannte Grenze (Verweis auf die Umgebung selbst oder auf einen Ordner ohne gezeigten Elternordner) steht im Port und hier; im Baum sind die Elternordner eines gezeigten Ordners in der Regel gezeigt, für dieses Ticket annehmbar. Lokaler Vorlagenordner: ein Wächter je Prozess, zählt die Fenster, endet mit dem letzten (Test). `watchFolder` liefert seinen Griff; `close()` an `TranscriptIndex` und `DesktopArchive` angeschlossen. Die zwölf Fälle aus `file-watcher.test.ts` stehen mit unveränderten Rümpfen in `tests/file-watcher/conformance.ts` (Fabrik), dazu zwei neue. Mutation: neues Anhängen nach `error` abgeschaltet → „ein Fehler führt zu error, einem neuen Anhängen und rescan“ scheitert; zurückgesetzt. Die genannten Tests: 16 Dateien, 200 Tests grün. Wellenlauf bei 5b1443a (enthält b164b0a): `npm run check` und `npm run test:e2e` grün, nur Linux. Keine neuen Unterdrückungen, keine Tests abgeschwächt.
