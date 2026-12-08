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

- [ ] Ein Test gegen das Fixture-Home aus `technik/61` (`tests/unit/main/adapters/claude-data/sdk-listing.test.ts`, gleiche Schutzregeln: nie das echte `~/.claude`) benennt eine Session in einem verlegten Ordner um und archiviert sie; der erwartete Inhalt steht als JSON neben den anderen erwarteten Werten.
- [ ] Sessions in passenden Ordnern verhalten sich unverändert (bestehende Fälle grün).
- [ ] `npm run check` grün.

## Comments
