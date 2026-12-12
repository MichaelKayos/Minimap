---
stage: verify
---
# 71: Auflösen und Lesen über den Datei-Port

**What to build:** Die sieben Varianten von „Pfad auflösen und prüfen, dass er in der Umgebung liegt“ und das Lesen von Dateien ziehen hinter `ports/environment-files.ts`. Workflow und Einrichtung importieren danach nichts mehr aus `explorer/*` und kein `node:fs`.

**Type:** task

**Blocked by:** 54, 57

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt D5. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- Port, zweiter Teil: `resolveEntry(env, relative)`, `resolveNew(env, relative)`, `checkReference(env, relative)` (tiefster vorhandener Teil liegt innen, der Rest darf fehlen), `readText(target, maxBytes)`, `readBytes(target, maxBytes)`, `readDir(folder)`, `stat(target)` mit einer undurchsichtigen `version`. Signaturen wie im Review, Abschnitt D.
- Adapter `src/main/adapters/node-files/resolve.ts`. Er vereint `entries.resolveEntry` (:71-87), `save.whereToWrite` (:40-66), `newEntry` in `canvas-file.ts` (:103-123), `write.checkReference` (:94-110), `read.resolveRoot` (:50-72), `folders.resolveFolder` (:62-75) und `delete.isEnvironment` (:76).
- In zwei Schritten mit je eigenem Commit: erst auflösen, dann lesen.
- Das Speichern des Editors an Ort und Stelle (`save.ts:91-150`) bleibt ein eigener Weg.

## Dateien

- `src/main/explorer/entries.ts`, `save.ts`, `canvas-file.ts`, `preview.ts`, `delete.ts`
- `src/main/workflow/read.ts`, `write.ts`, `images.ts`, `repo-config.ts`, `templates.ts`
- `src/main/setup/setup.ts`, `src/main/folders.ts`
- `eslint.config.js`

## Risiken

- Überschneidung mit `codebase-quality/44` und `46` (Tests für Explorer und Workflow).
- Nur das letzte Pfadglied wird mit `O_NOFOLLOW` geöffnet; ein nach der Prüfung ausgetauschter Elternordner bleibt eine bekannte Grenze und wird hier nicht behoben.

## Abnahmekriterien

- [x] Eine JSON-Fixture beschreibt einen Baum mit Links (auch nach außen) und Fälle „Eintrag → erwartetes Ergebnis“; der Test legt den Baum in einem Temp-Ordner an.
- [x] `src/main/workflow/**` und `src/main/setup/**` importieren nichts aus `src/main/explorer/**`.
- [x] ESLint verbietet `node:fs` und `node:fs/promises` unter `src/main/workflow/**` und `src/main/setup/**`, mit Test.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, Umsetzung in zwei Commits wie im Entwurf (erst auflösen, dann lesen). `npm run check` grün (385 Testdateien, 3980 Tests, 15 übersprungen; fallow nur berichtend). E2E nicht gelaufen.
- Port `ports/environment-files.ts`, zweiter Teil: `resolve` (das volle Ergebnis: `entry`, `link` mit `to: outside | missing`, `absent`, `outside`, `unreachable` mit `code`), `resolveEntry`, `resolveNew`, `checkReference`, `readBytes(target, maxBytes, { mode: 'whole' | 'start', follow })`, `readText(target, maxBytes, { follow })`, `readDir`, `stat(target, { follow })` mit undurchsichtiger `version`. Adapter `adapters/node-files/resolve.ts` und `read.ts`; das Objekt `environmentFiles` in `text-files.ts` fasst alles zusammen. `makeFolder` kann jetzt `{ parents: true }` (`mkdir -p`, markiert wie jedes Schreiben). `sha256OfText` steht jetzt in `text-files.ts` statt in `explorer/canvas-file.ts`.
- Abweichung: `resolve` ist eine fünfte Methode neben den im Entwurf genannten; `save`, `canvas-file`, `preview`, `delete` und `resolveRoot` brauchen den Grund (Verweis nach außen oder ins Leere, Ordner fehlt), den `resolveEntry` nicht nennt. Vorher lösten sie dafür jeweils noch einmal mit `realpath` auf. `resolveFolder` (`folders.ts`) und `resolveRoot` (`workflow/read.ts`) bleiben als dünne Schichten über dem Port, weil sie eigene Ergebnisse haben (Startordner `''`, `RootProblem`). `explorer/entries.resolveEntry` und `workflow/write.checkReference` reichen nur noch an den Port weiter; so bleibt `ipc/routes/workflow.ts` unberührt.
- Die sieben Varianten (Zeilen beim Start: `write.checkReference` stand bei 93-108, `folders.resolveFolder` bei 70-81, der Rest wie im Entwurf) und wie sie Verweise behandelten:
  1. `entries.resolveEntry`: Pfad erst dem Namen nach (`containsPath`, nicht die Umgebung selbst), dann `realpath` des Ordners, letztes Glied per `lstat` ohne zu folgen, Ziel per `realpath` und nur innen herausgegeben. Jetzt der Kern `resolve`, gleiche Regeln.
  2. `save.whereToWrite`: wie 1, für eine neue Datei Name und `realpath` des Ordners, Öffnen mit `O_NOFOLLOW`/`O_EXCL`. Jetzt `resolve` (`absent` = neue Datei); das Öffnen an Ort und Stelle bleibt.
  3. `canvas-file.newEntry`: wie 2. Jetzt `resolve`; der Wettlauf-Zweig „gibt es inzwischen doch“ entfällt, weil nur noch einmal aufgelöst wird.
  4. `write.checkReference`: `relativePath` (kein `..`), tiefster vorhandener Teil per `realpath` gegen `realpath(Umgebung)`, ein Verweis ohne Ziel am Ende zählt nicht. Unverändert nach `resolve.ts` verschoben.
  5. `read.resolveRoot`: Name, dann `realpath` des ganzen Pfads gegen `realpath(Umgebung)`, dann `stat`. Jetzt über `resolve`: strenger, weil auch der Ordner darüber innen liegen muss (ein Weg über einen Verweis nach draußen und zurück galt vorher). Ein Basisordner, der ein Verweis mit Schleife ist (ELOOP), heißt jetzt `missing` statt `unreadable`.
  6. `folders.resolveFolder`: `realpath` des ganzen Pfads gegen die Umgebung, ohne Prüfung des Namens. Jetzt `''` (und was dem Namen nach die Umgebung ist) = die Umgebung, sonst `resolveEntry` und Ordner. Strenger: `../<Umgebung>/x` und Wege durch einen Ordner-Verweis nach draußen und zurück gelten nicht mehr. Die Oberfläche schickt solche Pfade nicht.
  7. `delete.isEnvironment`: kein Verweis und `realpath` gleich dem der Umgebung. Steht jetzt im Kern: Für alle Aufrufer ist die Umgebung unter anderem Namen (wirkt nur unter Windows, wo `containsPath` die Schreibung faltet) `outside`; vorher lehnte nur das Löschen sie ab, Vorschau und Canvas sahen einen Ordner (also „fehlt“).
  Vorher verglichen 1-3, 6, 7 gegen die Umgebung, wie sie dasteht, 4 und 5 gegen `realpath(Umgebung)`. `resolve` nimmt die Umgebung, wie sie dasteht (sie ist beim Öffnen schon aufgelöst, `open-environment.ts`); `checkReference` bleibt bei `realpath`. Kein Aufrufer ist weiter geworden.
- Tests mit Verweisen nach außen je Art: Fixture `adapters/node-files/fixtures/resolve.json` (25 Fälle für `resolve` und `checkReference`, `resolveEntry`/`resolveNew` dagegen geprüft); Lesen: `preview.test.ts` (schon da), `canvas-file.test.ts` (neu: Ordner-Verweis nach außen), `read.test.ts` (`O_NOFOLLOW` ohne `follow`); Schreiben: `save.test.ts` und `canvas-file.test.ts` (neu: neue und vorhandene Datei durch einen Ordner-Verweis); Löschen: `delete.test.ts` (schon da); Bilder: `images.test.ts` (neu: Datei- und Ordner-Verweis nach außen; durch den Ordner-Verweis heißt das wie vorher `missing`, nicht `refused`).
- Vorlagen im Repository: Die Prüfung, die technik/57 vor dem Ersetzen verloren hatte, ist zurück. `writeTemplate` und `deleteTemplate` prüfen den Ort (`checkReference`) in der Warteschlange noch einmal, beim Schreiben nach dem Anlegen des Ordners. Test mit einem Verweis, den erst die zweite Prüfung sieht (`templates.test.ts`).
- Lesen: `readBytes` ersetzt die Leser in `workflow/read.ts`, `workflow/images.ts`, `explorer/preview.ts` und `explorer/canvas-file.ts`. Eine Canvas wird jetzt bis zur Grenze gelesen, nicht nur bis „Größe beim Öffnen + 1“: Wächst sie währenddessen, kommt kein abgeschnittener Text mehr. Bilder und Vorschau: Der Puffer ist höchstens ein Stück (64 KiB) größer als die Daten.
- Einrichtung, Benutzervorlagen (`setup-templates/` im Benutzerdatenordner, nicht in der Umgebung): vorher `readFile(…, 'utf8')`, jetzt `readText` mit `follow: true` (ein Verweis dort gilt weiter), höchstens 1 MB, mit `O_NONBLOCK`. Ungültiges UTF-8 oder ein Nullbyte machen die Vorlage jetzt unbrauchbar (dann gilt die eingebaute), statt Ersatzzeichen einzusetzen.
- ESLint (`eslint.config.js`, Test `tests/lint/grenzen.test.ts`): unter `src/main/workflow/**` und `src/main/setup/**` ist `node:fs`, `node:fs/promises`, `fs` und `fs/promises` ganz verboten (auch als Typ) und jeder Import aus `src/main/explorer`; Tests ausgenommen.
- Nicht angefasst: Explorer-Teile außerhalb der Liste lesen weiter direkt (`entries.readEntries`, `folders.listFolders`, `canvas-file.vaultRootOf`, `delete` für Papierkorb und Löschen, `preview-watch.stateOf`; letzteres könnte später `stat().version` nehmen, siehe technik/80). Das Speichern des Editors an Ort und Stelle und sein SHA-1 bleiben (technik/77).
- Bekannte Grenze (wie im Entwurf): Nur das letzte Pfadglied wird mit `O_NOFOLLOW` geöffnet; ein nach der Prüfung ausgetauschter Elternordner bleibt offen. Ebenso bleibt in `checkReference` ein Verweis ohne Ziel mitten im Pfad unbemerkt (dann scheitert das Anlegen).
- Für E2E zu beobachten (nicht gelaufen): Explorer (öffnen, Vorschau, löschen, umbenennen, Verweise nach innen und außen), Speichern im Editor, Canvas, Board (Tickets, Bilder in Tickets, Vorlagen, `.minimap/workflow.json`), Projekt einrichten.
- 2026-12-09, Berichtigung aus technik/112: Die Sätze zu `resolveRoot` und `folders.resolveFolder` oben („Wege über einen Verweis nach draußen und zurück gelten nicht mehr“) stimmen nicht. Es gilt: Ein Weg hinaus und zurück gilt, wenn der aufgelöste Ordner in der Umgebung liegt, und benutzt wird genau das aufgelöste Ziel. Abgelehnt wird ein `..`, das den Pfad, wie er dasteht, hinausführt, und ein Verweis als letztes Glied in einem Ordner draußen. Fall `link-out/back/a.ts` in `fixtures/files/resolve.json` und Fall in `fixtures/files/conformance-cases.json`.
