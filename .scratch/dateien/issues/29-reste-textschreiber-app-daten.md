# 29: Reste am Textschreiber und an den App-Daten

**What to build:** Reste am Textschreiber und an den App-Daten.

**Type:** task

**Blocked by:** 28

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 1.9. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 3.7 und 2.2. **Was:** Wiederholen bei „belegt“ nur unter Windows; `.probe`-Dateien werden aufgeräumt; `deleteTemplate` löscht mit Bedingung. App-Daten: Jede Datei trägt `version`; gültiges JSON falscher Form wird wie eine kaputte Datei beiseitegelegt; `setBoardPreferences` schreibt einmal.

## Abnahmekriterien

- [ ] Je Punkt ein Test oder ein Fall in `fixtures/files/`.

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 1.
- 2026-12-09, umgesetzt (Branch `pol/dateien-29`), Kriterien noch nicht abgehakt. Je Punkt, erst nachgestellt (Test scheiterte vorher), dann behoben:
  1. **Wiederholen nur unter Windows.** Traf zu: `replaceWith` in `node-files/write.ts` und in `app-data/json-file.ts` wiederholte `EBUSY`/`EPERM`/`EACCES` auch unter Linux und macOS (zehn Versuche à 20 ms, 50 à 5 ms), wo es echte Absagen sind. Jetzt nur bei `platform.id === 'win32'`; `writeJsonFile` nimmt `{ retryBusy }`, der Adapter reicht es durch (die Datei läuft auch als Skript ohne `platform`). Das erneute Hashen je Versuch bleibt, weil es unter Windows gewollt ist (Änderung während des Wartens, Fall „merkt eine Änderung …“). Test: Fall „wiederholt unter Linux und macOS auch bei EBUSY … nicht“ in `fixtures/files/text-files.json`; die drei Windows-Fälle tragen `skipOn: linux, darwin`. Dazu `tests/unit/main/adapters/app-data/json-file-busy.test.ts`. Unter Windows nicht gelaufen (nur über CI belegt).
  2. **`.probe`-Dateien.** Traf zu mit einer Einschränkung: Eine `.probe`-Datei ist nicht Abfall, sondern der Eintrag selbst unter dem Probenamen (`probeMove` benennt um und zurück). Ein Absturz dazwischen lässt die Nutzerdatei dort liegen; Löschen wie bei den Temp-Dateien wäre Datenverlust. Aufgeräumt heißt darum zurückbenennen: `probeMove` benennt Proben im selben Ordner zurück, die älter als eine Stunde sind (Änderungszeit) und deren Name frei ist; frische (laufende Probe) und solche mit belegtem Namen bleiben. Test: `tests/unit/main/adapters/node-files/probe.test.ts`. Das greift nur, wenn später in demselben Ordner ein Eintrag geprobt wird (Löschen im Explorer); einen Start-Sweep der ganzen Umgebung gibt es nicht.
  3. **`deleteTemplate` mit Bedingung.** Traf zu: Version prüfen, dann `remove` ohne Bedingung. Der Port kannte `{ version }` nur bei `writeText`; `remove` bekommt `options.expect: { version }` (Antwort `changed`, Prüfen und Löschen unter der Sperre des Ziels, nur für normale Dateien). `deleteTemplate` reicht `expected` dorthin. Tests: Fall „remove mit version …“ in `fixtures/files/conformance-cases.json` und „deleteTemplate unter Wettlauf“ in `templates.test.ts`. Wie bei `writeText` schützt das nicht gegen ein fremdes Programm zwischen Prüfen und `unlink` selbst (kein atomares bedingtes Löschen im Dateisystem).
  4. **App-Daten.** (a) `version`: Traf zu, `version` stand nirgends in den geschriebenen Dateien. Der Adapter schreibt sie in jede Datei und nimmt sie beim Lesen weg. `environments.json` war eine Liste und kann sie nicht tragen: Sie wird jetzt `{ version, entries }`; die Liste der Fassung 1 wird beim Lesen als `entries` angenommen (E2E legt sie noch so an). Ein älteres Minimap liest die neue Form als leere Liste der zuletzt geöffneten Umgebungen: das ist beim Zurückgehen der Preis. (b) Falsche Form: Traf zu, eine Liste oder Zahl in `settings.json` wurde still als leeres Objekt überschrieben. Jetzt wird sie vor dem Schreiben wie eine kaputte Datei als `<name>.corrupt-<Zeit>` gesichert (Protokoll mit `reason: 'wrong-shape'`); Lesen rührt sie nicht an. (c) `setBoardPreferences` schrieb je Schlüssel (bis zu vier Schreibvorgänge je Änderung); jetzt ein `update`. Tests: `tests/unit/main/adapters/app-data/index.test.ts` (version in jeder Datei, Fassung 1, falsche Form) und `preferences.test.ts` („schreibt die Datei je Änderung einmal“); bestehende Tests, die Dateien direkt lesen, erwarten `version: 1`.
  Geprüft: `typecheck`, `lint`, `vitest run tests/unit/main`, `quality:change`. `npm run check` und E2E nicht gelaufen (Speicher).
