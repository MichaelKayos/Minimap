# Neues beobachtetes Ding

Ein Ding, das ein Fenster zeigt und das sich von außen ändern kann (ein Ordner, eine Datei, der Branch), hält der Hauptprozess aktuell und schickt jeden neuen Stand als Ereignis. Die Schleife dafür steht einmal: `follow` und `poll` in `src/shared/util/follow.ts` (architecture/91). Ein neues Ding schreibt keine eigene.

Beispiele: der Explorer `src/main/explorer/file-watching.ts` und das Board `src/main/workflow/watch.ts` (mit dem Wächter), die Vorschau `src/main/explorer/preview-watch.ts` und der Branch `src/main/git/branch-watch.ts` (mit Nachsehen).

## Welcher Weg

- **Mit dem Wächter** (`follow`): Das Ding liegt an einer festen Stelle in der Umgebung, ein Ordner oder eine Datei. Der Port `FileWatcher` (`src/main/ports/file-watcher.ts`) meldet, `follow` sammelt, liest eins zur Zeit, verwirft einen gleichen Stand und zählt die Stände.
- **Mit Nachsehen** (`poll`): Der Wächter reicht nicht, etwa weil ein Verweis auf dem Weg woanders hinzeigen kann oder die Stelle über der Umgebung liegt (`.git`). `poll` sieht mit einem günstigen Blick nach (`stat`, ein Stand), liest nur bei einem anderen Blick und sieht seltener nach, solange sich nichts ändert: den Grundabstand 5 s lang, dann das Doppelte, ab 30 s das Vierfache. Der Leistungsvertrag dazu steht in `tests/unit/main/explorer/preview-watch.platform.test.ts` (Abfragen je Minute einer unveränderten Vorschau).

Auch ohne Wächter folgt die Sessionliste (`src/main/sessions/sessions.ts`, sessions/49): Meldungen kommen aus Transkripten, Terminals und Aktionen, gelesen wird für alle offenen Fenster, ohne Vergleich (`same: () => false`). Muss ein Aufrufer auf den neuen Stand warten, ruft er `now()` (dort `pushNow`, etwa vor dem Trennen beim Beenden einer Session).

Nicht für die Status-Abfrage der Sessions: Sie hat ihre eigene Regel (`src/shared/sessions/poll-interval.ts`, sessions/47).

## Dateien

1. Vertrag: ein `event` für den Stand in `src/shared/contract/<bereich>.ts` (mit Zähler `revision`, wenn Stände sich überholen können), dazu die Anfrage `show…`, mit der das Fenster sagt, was es zeigt. Siehe [Anfrage oder Ereignis](anfrage-oder-ereignis.md).
2. Funktion: `src/main/<bereich>/<ding>-watch.ts`. Je Fenster ein Teil über `WindowPart` (`src/main/page/connection-scope.ts`), das mit dem Bereich der Verbindung endet. Darin `follow({ read, same, publish, collectMs, failed })` und `watcher.watch(…)`, dessen `touched` und `rescan` `touch()` rufen; oder `poll({ look, apply, ms, failed })`. Den Wächter als Parameter nehmen, nie den Adapter importieren (ESLint, `allowedModules.fileWatcher`). Was gereicht wird, ist der Verteiler (architecture/137): Er hängt jede Regel an den einen Wächter der Umgebung, darum braucht ein neues Ding keinen eigenen und darf seine Regel so eng wählen, wie es liest.
3. Aufruf: Die Route `src/main/ipc/routes/<bereich>.ts` ruft die Funktion mit `parts.watcher` (so der Explorer); hält ein Objekt aus dem Zusammenbau den Zustand, bekommt es den Wächter dort (so das Board, `createReviewBoard` in `src/main/app/phases/providers.ts`). Bei `poll` braucht es keinen Wächter (Vorschau, Branch). Andere Ordner (Route, Zusammenbau) importieren sie über die Einstiegsdatei `src/main/<bereich>/index.ts`; dort eine Zeile `export { … } from './…'` (architecture/108).
4. Oberfläche: der Store hört das Ereignis (`api.bereich.onName`), etwa `src/renderer/src/stores/git-branch.ts`; siehe [Anfrage oder Ereignis](anfrage-oder-ereignis.md).

Hat die Route noch kein Feld `watcher`: Feld in ihren Parts und eine Zeile in `src/main/ipc/routes/all.ts`. Der Zusammenbau gibt den Wächter schon (`AppParts.watcher`, gewählt in `src/main/app/host-parts.ts`).

## Tests

- Die Funktion mit dem Fake `tests/fakes/file-watcher.ts` (`fakeFileWatcher()`): Der Test löst `touch`, `rescan` oder `emit` selbst aus. Kein eigener Fake.
- Mit `poll`: einen kleinen Grundabstand übergeben oder mit falscher Uhr (`vi.useFakeTimers`) zählen, nie Zeit messen.
- Die Schleife selbst prüft `tests/unit/shared/util/follow.test.ts`.

Dateien ohne Tests (nachgezählt mit architecture/91): 4 (Schritte 1 bis 4), mit einem schon vorhandenen Ereignis 3, mit neuem Feld der Route 5. Vorher: 6 bis 8 (eigene Schleife, Wächter per Standard-Import des Adapters samt Ausnahme in `eslint-suppressions.json`, eigener Fake im Test).
