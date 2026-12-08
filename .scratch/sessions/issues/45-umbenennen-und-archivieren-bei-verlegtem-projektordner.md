---
stage: verify
---
# 45: Umbenennen und Archivieren scheitern bei verlegtem Projektordner

**What to build:** Eine Session, deren Transkript nicht in dem Projektordner unter `~/.claude/projects/` liegt, den das SDK aus ihrem `cwd` ableitet, lässt sich in Minimap weder umbenennen noch archivieren. Beides soll für jede Session gehen, die Minimap auflistet.

**Type:** bug

**Status:** ready-for-agent

Gefunden bei `technik/61` (SDK-Auflistung gegen ein Fixture-Home), siehe dort unter Comments.

## Befund

- Minimap gibt den `cwd` der Session als `dir` an das Agent SDK: `src/main/archive.ts:27` (`deps.archive(session.id, session.cwd)`) und `src/main/rename/rename.ts:160` (`renameEnded(deps, session.id, session.cwd, name)`), weiter über `src/main/adapters/claude-data/index.ts:34-35` an `renameSession(id, title, { dir })` und `archiveSession(id, { dir })`.
- Mit `dir` sucht das SDK die Session nur im Projektordner, den es aus `dir` kodiert. Liegt das Transkript in einem anderen Ordner (der Ordnername passt nicht zum `cwd`), scheitert der Aufruf mit „not found in project directory for …“.
- Nachgestellt mit dem Fixture-Home aus `technik/61`: Die Sessions in `projects/D--demo` haben den `cwd` `/Users/alice/code/demo`. Ausprobiert nur mit einem Wegwerf-Skript gegen eine Temp-Kopie (SDK 0.3.332), kein Test im Repository.
- Offen: wann das in der Praxis vorkommt (etwa ein Ordner, der nach dem Start der Session umbenannt oder verschoben wurde, ein `cd` in der Session, ein Home von einem anderen System). Bei der Triage klären und hier festhalten.

## Entwurf (Triage 2026-12-08, vom Nutzer freigegeben)

- Umbenennen und Archivieren rufen das SDK weiter mit `dir` auf. Scheitert der Aufruf, weil die Session in dem Projektordner nicht gefunden wird, folgt genau ein zweiter Aufruf ohne `dir` (das SDK durchsucht dann alle Projektordner). Andere Fehler gehen unverändert weiter.
- Damit verhalten sich Sessions in passenden Ordnern genau wie bisher, und das Durchsuchen aller Projekte kostet nur im Fehlerfall.
- Ort: der Adapter `src/main/adapters/claude-data/` (dort, wo `renameSession` und `archiveSession` mit `{ dir }` aufgerufen werden), nicht die Aufrufer.

## Mögliche Lösungen (Stand vor der Triage)

- `SessionMutationOptions.dir` ist optional; ohne `dir` durchsucht das SDK alle Projektordner (`sdk.d.ts`, „When omitted, all project directories are searched for the session file“). Möglich: ohne `dir` aufrufen, oder mit `dir` und bei „not found“ ohne wiederholen. Kosten des Durchsuchens bei vielen Projekten prüfen.
- Alternativ den tatsächlichen Projektordner aus der Auflistung mitführen, falls das SDK ihn liefert.

## Abnahmekriterien

- [x] Ein Test gegen das Fixture-Home aus `technik/61` (`tests/unit/main/adapters/claude-data/sdk-listing.test.ts`, gleiche Schutzregeln: nie das echte `~/.claude`) benennt eine Session in einem verlegten Ordner um und archiviert sie; der erwartete Inhalt steht als JSON neben den anderen erwarteten Werten.
- [x] Sessions in passenden Ordnern verhalten sich unverändert (bestehende Fälle grün).
- [x] `npm run check` grün.

## Comments

- Umsetzung wie im Entwurf: `src/main/adapters/claude-data/session-mutation.ts` (`inProjectDirOrAnywhere`) ruft das SDK mit `{ dir }`; nur beim Fehler „nicht im Projektordner“ folgt genau ein Aufruf mit `{}`. `index.ts` nutzt das für `renameSession` und `archiveSession`; die Aufrufer (`archive.ts`, `rename/rename.ts`) sind unverändert. Einzige Abweichung in der Form: die Hilfsfunktion liegt in einem eigenen Modul im Adapter-Ordner, damit sie ohne das SDK testbar ist.
- Erkennung des Fehlers (nachgelesen in `sdk.mjs`, SDK 0.3.332): Mit `dir` wirft `renameSession` ein `Error`, `archiveSession` einen `TelemetrySafeError` (Unterklasse von `Error`), beide mit dem Text `Session <id> not found in project directory for <dir>` (`<dir>` wie übergeben). Geprüft wird genau dieser Text mit der eigenen Session-ID und dem eigenen `dir`; jeder andere Fehler (auch „not found“ für andere ID oder anderen Ordner, oder kein `Error`) geht unverändert weiter, ebenso der Fehler des zweiten Aufrufs. Ändert ein künftiges SDK den Text, fällt der zweite Aufruf weg und es verhält sich wie vorher; der Fixture-Test schlägt dann an.
- Tests: `tests/unit/main/adapters/claude-data/sdk-listing.test.ts` hat zwei neue Fälle gegen das Fixture-Home (Umbenennen von `aaaa…01`, Archivieren von `bbbb…02`, beide in `D--demo` mit `cwd` `/Users/alice/code/demo`); erwartete Werte in `src/main/sessions/fixtures/expected/relocated.json`. Ohne die Änderung scheitern beide mit genau den Fehlern oben, mit ihr grün. Die beiden bisherigen Fälle prüfen jetzt über dieselben Hilfsfunktionen, inhaltlich unverändert. Dazu `tests/unit/main/adapters/claude-data/session-mutation.test.ts` (ein Aufruf bei Erfolg, genau ein zweiter bei „nicht gefunden“, keine dritte Wiederholung, andere Fehler unverändert).
- Wann das in der Praxis vorkommt (aus dem SDK-Code, nicht am echten Claude Code beobachtet): Die Auflistung nimmt als `cwd` den `relocatedCwd` einer Zeile `{"type":"relocated",…}` am Ende des Transkripts, sonst den ersten `cwd` im Kopf. Hauptfall ist also eine Session, die Claude Code als verlegt markiert hat (neuer Ordner, Transkript bleibt im alten Projektordner); Forks übernehmen die Marke. Ein Home von einem anderen System (wie die Fixture) gehört auch dazu. Ein `cd` in der Session zählt nicht, weil der erste `cwd` gilt. Ein umbenannter Ordner ohne Marke auch nicht: Der alte `cwd` kodiert weiter zum alten Ordnernamen (das SDK löst `dir` per `realpath` auf und nimmt bei Fehler den Pfad wie gegeben). Möglich, aber nicht geprüft: ein `cwd` über einen Symlink, dessen `realpath` anders kodiert als der Ordner.
- Kosten des Durchsuchens: Ohne `dir` probiert das SDK je Projektordner ein Öffnen (Umbenennen) bzw. `stat` (Archivieren) der Datei `<id>.jsonl`; das fällt nur im Fehlerfall an.
- Bekannte Grenze: Die Fixture-Fälle laufen wie die bisherigen unter Windows nicht (`it.skipIf(win32)`); nur unter Linux geprüft. E2E nicht gelaufen.
- `flock /tmp/minimap-check.lock npm run check` grün unter Linux: 398 Testdateien, 4180 Tests bestanden, 15 übersprungen (fallow nur berichtend; der eine Befund `WindowRef` in `src/main/windows.ts` ist älter).
