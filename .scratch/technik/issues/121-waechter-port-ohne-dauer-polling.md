# 121: Wächter-Port: kein Dauer-Polling, `rescan` bei verlorenen Ereignissen

**What to build:** Jeder `watch()` startet seit `80` einen eigenen Zeitgeber, der alle 2 s `realpath` und `stat` ruft. Der Explorer öffnet je gezeigtem Ordner einen Wächter (Grenze 10 000): Die App fragt im Leerlauf ständig das Dateisystem. Verlorene Ereignisse meldet der Port nicht, und nach einem Fehler hängt nichts neu an.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.5. Plan: [Fundament](../specs/fundament.md), Welle 2.

## Entwurf

- `src/main/adapters/chokidar/file-watcher.ts:131`: Zeitgeber ohne Bedingung. Bei `f29752e` liefen solche Zeitgeber nur im Fehlerzustand. Nur prüfen, solange die Wurzel fehlt oder ein Fehler anliegt, oder ein gemeinsamer Zeitgeber für alle Wächter.
- `rescan` heißt künftig „Ereignisse können verloren sein“ (`ports/file-watcher.ts:21-24` kennt nur den Wechsel der Wurzel). Der Adapter meldet es bei `error` und bei einem rohen Ereignis ohne Dateinamen (`:94-96`, heute verworfen). Das passt auf die Rescan-Kennung von `notify`.
- Nach `error` hängt der Adapter neu an; der Explorer protokolliert heute nur (`explorer/watch.ts:81-83`).
- Der Explorer beobachtet `join(umgebung, ordner)` und verfolgt den Inode nicht mehr selbst (`explorer/watch.ts:66,70`). Das Board beobachtet den lokalen Vorlagenordner je Fenster: einmal je Prozess reicht.
- `watch-folder.ts:99` verwirft seinen Griff: aufbewahren und beim Abbau schließen.
- Drei Abfrage-Schleifen mit 500 ms außerhalb des Ports (`preview-watch.ts`, `canvas-watch.ts`, `git/branch-watch.ts`): hinter den Port oder am Ort begründen.
- Die Konformität des Wächters ist fest mit chokidar verdrahtet: nach einer Fabrik parametrisieren.

## Abnahmekriterien

- [ ] Test mit falschen Zeitgebern: Ein Wächter auf einen vorhandenen Ordner ruft im Leerlauf über 10 s kein `stat` und kein `realpath`.
- [ ] Test: Ein Fehler des Wächters führt zu `rescan` und zu einem neuen Anhängen.
- [ ] Der Explorer hält keinen eigenen Inode-Vergleich mehr.
- [ ] Die Konformitätssuite nimmt eine Fabrik.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.5.
