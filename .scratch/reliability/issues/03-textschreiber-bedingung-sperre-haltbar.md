---
stage: verify
---

# 03: Textschreiber: Bedingung vor jedem Umbenennen, Sperre je Ziel, haltbar

**Früher:** `technik/95`

**What to build:** Der Textschreiber des Datei-Ports prüft seine Bedingung vor jedem Umbenennversuch neu, schreibt je Ziel nacheinander, legt mit `absent` nichts über eine inzwischen entstandene Datei, und das Ergebnis behält die Rechte der Datei und übersteht einen Stromausfall.

**Type:** task

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 3.3. Plan: [Fundament](../../architecture/specs/fundament.md), Welle 0.

## Entwurf

- `replaceWith` (`src/main/adapters/node-files/text-files.ts:60-70`) wiederholt `rename` bis zu zehnmal im Abstand von 20 ms, ohne `refusal()` erneut zu fragen. Unter Windows greift die Wiederholung genau dann, wenn ein anderer Prozess die Datei hält. Vor jedem Versuch die Bedingung neu prüfen.
- Eine Sperre je Zielpfad im Adapter (eine Kette je Pfad): Zwei `writeText` auf dasselbe Ziel laufen nacheinander. `serially` in `workflow/write.ts:45` bleibt für Abläufe aus mehreren Schritten; `saveCanvas` ist damit auch geschützt.
- `expect: 'absent'`: mit `link(temp, target)` anlegen (scheitert mit `EEXIST`) und die Temp-Datei danach löschen, statt `lstat` und `rename`. Wo das Dateisystem keine harten Verweise kann, der Weg von `createExclusive`.
- Vor dem Umbenennen die Temp-Datei mit `fsync` sichern und den Modus der vorhandenen Datei übernehmen.
- Liegengebliebene `.<name>.minimap-*.tmp` desselben Ziels, die älter als eine Stunde sind, räumt der nächste Schreibvorgang weg.
- Die Fälle stehen als JSON-Tabelle neben den anderen Fixtures des Adapters (Ausgangszustand, Aufruf, Störung, erwartetes Ergebnis).

## Abnahmekriterien

- [x] Test: Ändert sich die Datei, während `rename` mit `EBUSY` wiederholt wird, ist das Ergebnis `changed`, und die fremde Änderung bleibt stehen.
- [x] Test: Entsteht die Datei zwischen Prüfung und Anlegen, ist das Ergebnis bei `absent` `exists`, und ihr Inhalt bleibt.
- [x] Test: Zwei gleichzeitige `writeText` mit demselben `{ sha256 }` auf dasselbe Ziel ergeben einmal `saved` und einmal `changed`.
- [x] Test (nicht unter Windows): Eine Datei mit Modus `0755` hat ihn nach dem Schreiben noch.
- [x] Die Fälle laufen aus einer JSON-Tabelle.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 3.3.
- 2026-12-08, umgesetzt (Branch `fund/technik-95`, auf `feature/fundament` mit 62b41f5). `npm run check` grün unter Linux (411 Testdateien, 4340 Tests). Die neuen Fälle der Tabelle scheitern mit dem alten Adapter (7 von 19), mit dem neuen laufen alle.
  - Tabelle: `src/main/adapters/node-files/fixtures/text-files.json`, Läufer in `tests/unit/main/adapters/node-files/text-files.test.ts`. Die bisherigen `writeText`-Fälle stehen jetzt auch dort; nur „meldet sich als schreibend“ bleibt als eigener Test.
  - Abweichung: `'absent'` prüft nicht mehr vorher mit `lstat`, sondern nur über `link` (`EEXIST`). Ohne harte Verweise (`EPERM`, `ENOTSUP`, `EOPNOTSUPP`, `ENOSYS`, `EXDEV`, `EMLINK`) schreibt es wie `createExclusive` direkt mit `wx` ins Ziel, dann ohne Temp-Datei und damit nicht atomar. Welchen Code Windows auf FAT für `link` liefert, ist nicht geprüft; liefert es einen anderen, scheitert `writeText(…, 'absent')` dort mit einem Fehler statt anzulegen.
  - `fsync`: über `writeFile(…, { flush: true })` für die Temp-Datei. Nicht durch einen Test belegt. Der Ordner wird nach dem Umbenennen nicht mit `fsync` gesichert, und `chmod` läuft nach dem Flush; ein Stromausfall genau dazwischen kann den Modus verlieren.
  - Modus: übernommen nur unter macOS und Linux (aus `lstat`, nur bei einer normalen Datei). Unter Windows bleibt es wie bisher, weil der Modus dort nur der Schreibschutz ist. Nur unter Linux geprüft, nicht unter macOS.
  - Sperre je Ziel im Adapter (`locked`, gleiche Kette wie `serially` in `workflow/write.ts`). Schlüssel ist der Pfad, wie der Aufrufer ihn übergibt; zwei Schreibweisen desselben Ziels (Groß/klein unter Windows und macOS) teilen sich keine Sperre.
  - Aufräumen: Temp-Dateien `.<name>.minimap-<12 Hex>.tmp` desselben Ziels, deren Änderungszeit über eine Stunde zurückliegt, löscht der nächste `writeText` auf dieses Ziel.
  - Nicht hier: das Speichern des Editors an Ort und Stelle (`explorer/save.ts`, Review 3.2) läuft weiter nicht über den Port und nicht über die Sperre.
- 2026-12-08, Review: Alle Kriterien gegen den Code und die Tests geprüft. `npx vitest run tests/unit/main/adapters/node-files/text-files.test.ts` grün (23 Tests); mit dem alten `text-files.ts` scheitern die 7 neuen Fälle (Änderung während EBUSY, `absent` mit Datei dazwischen, zwei gleichzeitige Aufrufe, Modus 0755/0600, Aufräumen). Die bisherigen Fälle stehen vollständig in der Tabelle. `npm run check` grün unter Linux (411 Testdateien, 4340 Tests). Keine neuen eslint-disable, fallow-ignore oder Unterdrückungen, keine Änderungen außerhalb des Tickets. Offene Punkte wie im Kommentar oben dokumentiert (Modus nicht unter macOS geprüft, `link`-Fehlercode unter Windows/FAT ungeprüft, kein `fsync` des Ordners).
