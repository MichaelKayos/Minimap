# 109: Datei-Port: relative Einträge, Version, `update`, geschlossene Gründe

**What to build:** Der Port `EnvironmentFiles` nimmt Umgebung und relativen Eintrag statt eines absoluten Pfads, gibt beim Lesen eine Version zurück, schreibt gegen diese Version und nennt Fehler als geschlossene Menge von Gründen. Prüfen und Benutzen sind damit ein Aufruf, und ein Adapter in Rust könnte ihn ohne Zwischenschicht erfüllen.

**Type:** task

**Blocked by:** 95

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.1. Plan: [Fundament](../specs/fundament.md), Welle 2.

## Entwurf

- Heute (`src/main/ports/environment-files.ts:7-9`): Aufrufer lösen einen Eintrag zu einem absoluten Ziel auf und geben es zurück. Die Lücke zwischen Prüfen und Benutzen ist Teil des Ports; ein Lesen des Boards kostet je Ticket mindestens zwei Aufrufe (`workflow/read.ts:24-28`).
- Neu: `readText(environment, entry) → { text, version } | { reason }`, `writeText(environment, entry, text, expect: { version } | 'absent' | 'any')`, `update(environment, entry, fn: (text) => string | undefined)` (lesen, ändern, schreiben unter der Sperre des Ziels, mit Wiederholung bei `changed`), `createExclusive`, `makeFolder`, `remove`, `list`. Vorbild: `Vault.process` und `DataAdapter` mit normalisierten relativen Pfaden bei Obsidian (Review 5.2, O1 bis O3).
- `version` ist für Aufrufer undurchsichtig (heute der SHA-256). Kein Aufrufer hasht mehr selbst; `sha256OfText` wird außerhalb des Adapters nicht mehr importiert.
- Gründe als Vereinigung: `missing`, `not-a-file`, `outside`, `too-large`, `not-text`, `locked`, `changed`, `exists`, `failed`. Keine errno-Texte in Ergebnissen (`environment-files.ts:41`, `workflow/read.ts:48`, Fixture `resolve.json` erwartet `ENOENT`/`ENOTDIR`), kein Vergleich auf `.code` bei Aufrufern (`canvas-file.ts:51`, `write.ts:364`, `repo-config.ts:117`, `templates.ts:162`, `setup.ts:234`), keine Meldung von Node an den Nutzer.
- `writing()` ist die einzige synchrone Methode und gilt für den ganzen Prozess: durch ein Ereignis oder eine Abfrage je Umgebung ersetzen.
- Umgestellt werden hier Board (`workflow/*`), Einrichtung (`setup/*`) und Canvas (`explorer/canvas-file.ts`). Der Explorer folgt im eigenen Ticket.
- Zwei Absichten beim Lesen benennen (Kommentar am Port): Lesen zum Anzeigen darf später aus einem Zwischenspeicher kommen, Lesen zum Schreiben nie.

## Abnahmekriterien

- [x] Kein Aufrufer in `src/main/workflow`, `src/main/setup` und `explorer/canvas-file.ts` hält einen absoluten Pfad der Umgebung, den er an den Port zurückgibt.
- [ ] Kein Vergleich auf `.code` und kein errno-Text außerhalb von `src/main/adapters/`.
- [x] `sha256OfText` hat außerhalb des Adapters keinen Aufrufer.
- [x] `update` ist getestet: gleichzeitige Änderung von außen führt zur Wiederholung, nach der Grenze zu `changed`.
- [ ] Die Tests von Board, Einrichtung und Canvas sind grün; E2E-Stufe `fake` ist grün.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.1.
- 2026-12-09, umgesetzt (fund/technik-109). Port `ports/environment-files.ts`: `readText`, `readData`, `writeText`, `update`, `createExclusive`, `makeFolder`, `remove`, `list`, `kind`, `checkReference`, `writing(environment)`, alle mit Umgebung und relativem Eintrag; Gründe als `FileReason` (die neun aus dem Entwurf). Adapter: neu `adapters/node-files/entries.ts` (Auflösen, Prüfen, Benutzen in einem Aufruf, Fehler werden dort zu Gründen), Schreiben aus `text-files.ts` nach `write.ts` verschoben, `text-files.ts` fasst nur noch zusammen. `version` ist der SHA-256 der gelesenen Bytes (gleich wie vorher, darum bleiben die Kennzeichen in der Oberfläche gleich). Umgestellt: `workflow/read.ts`, `write.ts`, `repo-config.ts`, `templates.ts`, `images.ts`, `setup/setup.ts`, `explorer/canvas-file.ts`. Meldungen an die Oberfläche sind jetzt `<Grund>: <Eintrag>` statt der Meldung von Node.
- `npm run check` grün (VITEST_MAX_WORKERS=1; 421 Testdateien, 4532 Tests, 15 übersprungen). `npm run quality:change -- --base feature/fundament`: „No issues in 26 changed files“ (nach frischem `npm test` für die Coverage; mit veralteter Coverage meldete fallow geschätzte CRAP-Werte, nach dem Ersetzen dreier `switch` durch Tabellen und einem frischen Lauf nichts mehr).
- Offen: „Kein Vergleich auf `.code` und kein errno-Text außerhalb von `src/main/adapters/`“ gilt für Board, Einrichtung und Canvas, aber nicht für den ganzen Hauptprozess: `explorer/save.ts` (`describe`, Fehlercodes des Editors) und `explorer/file-list.ts` (`GONE`) vergleichen weiter auf `.code`. Beide gehören zum Explorer (technik/111; `save.ts` steht dort nicht in der Liste und sollte ergänzt werden). Darum nicht abgehakt.
- Offen: E2E-Stufe `fake` nicht selbst gelaufen (läuft beim Koordinator je Welle); die Unit-Tests von Board, Einrichtung und Canvas sind grün. Darum Kriterium 5 nicht abgehakt und keine `stage: verify`.
- Abweichungen vom Entwurf: (1) Zusätzlich zu den genannten Methoden `kind(environment, entry, { follow })` (Basisordner prüfen, Verweis an einer Stelle erkennen) und `readData` (Bilder der Tickets, `workflow/images.ts`, das sonst ein absolutes Ziel an `readBytes` zurückgab). technik/111 plant `readBytes(environment, entry, limit)`; `readData` kann darin aufgehen. (2) Für den Explorer bleiben bis technik/111 die absoluten Methoden `resolve`, `resolveEntry`, `readBytes`, `readTextAt` und `writeTextAt` (vorher `writeText`, nur noch von `explorer/save.ts` benutzt; `readTextAt` liest die Benutzervorlagen der Einrichtung im Benutzerdatenordner, dort gilt ein Verweis weiter). `resolveNew`, `readDir`, `stat` und die absoluten `createExclusive`/`makeFolder`/`remove` sind entfernt. (3) `writing()` ist jetzt `writing(environment)`: je Umgebung, nach der gefragt wurde, zählt der Adapter die Schreibvorgänge mit einem Ziel darin (auch unter ihrem aufgelösten Pfad). (4) `Resolved.unreachable` trägt `reason: 'missing' | 'failed'` statt des errno-Codes; `fixtures/files/resolve.json` entsprechend (`ENOENT` und `ENOTDIR` sind beide `missing`). (5) `update` nutzt bisher nur die Einrichtung (`appendTo`); Tickets und `spec.md` schreiben gegen die gelesene `version` mit eigener Wiederholung wie vorher, weil das Ändern dort asynchrone Fakten braucht (Board lesen) und die Tests das Dazwischenschreiben an `writeText` hängen. (6) `resolveRoot` liefert weiter einen absoluten Pfad, aber nur für den Wächter (`workflow/watch.ts`); Lesen und Schreiben nehmen `checkRoot` (relativ).
- Verhaltensänderungen in Randfällen: Lokale Session-Vorlagen gehen über den Port mit dem Benutzerdatenordner als Wurzel (`templates/<id>.md`); ein Ordner `templates`, der als Verweis aus dem Benutzerdatenordner hinausführt, gilt nicht mehr, und der Benutzerdatenordner selbst muss existieren (in der App immer; der Test legt ihn jetzt an). Ein Verweis ins Leere an der Stelle von `workflow.json` beim Schreiben ergibt `failed` statt `refused`; eine zwischen Planen und Ausführen gelöschte Datei in der Einrichtung ergibt `changed` statt `outside`; eine Canvas, die ein Ordner ist, ist `unreadable` statt `missing`; ein Bild hinter einem Ordner-Verweis nach draußen bleibt `missing`, ein Bild-Verweis nach draußen `refused` (wie vorher, über `kind` mit `follow: false`). Gleich bleibt: Ein Pfad durch einen Ordner-Verweis nach draußen gilt als nicht vorhanden, ein Verweis nach draußen am Ende als vorhanden.
- Das Kennzeichen in `setup.json` (`setupHash`) rechnet `setup.ts` jetzt selbst mit `node:crypto`: Es ist kein Stand einer Datei, sondern ein Wert, der über Versionen der App gleich bleiben muss. Tests rechnen erwartete Werte mit `tests/sha256.ts`, nicht mehr mit `sha256OfText` aus dem Adapter.
- Für technik/110: Der Port bleibt ein Objekt `environmentFiles` aus `adapters/node-files/text-files`; Einspritzen über den Zusammenbau ist unverändert offen. Für technik/112: Die Tabelle `fixtures/files/text-files.json` prüft jetzt `writeTextAt` (absolut); die neuen relativen Fälle (`readText`, `writeText`, `update`, `createExclusive`, `makeFolder`, `remove`, `list`, `kind`) stehen noch als TypeScript in `tests/unit/main/adapters/node-files/text-files.test.ts` und `read.test.ts`.
