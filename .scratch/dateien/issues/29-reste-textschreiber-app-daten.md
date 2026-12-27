---
stage: verify
---

# 29: Reste am Textschreiber und an den App-Daten

**What to build:** Reste am Textschreiber und an den App-Daten.

**Type:** task

**Blocked by:** 28

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 1.9. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 3.7 und 2.2. **Was:** Wiederholen bei „belegt“ nur unter Windows; `.probe`-Dateien werden aufgeräumt; `deleteTemplate` löscht mit Bedingung. App-Daten: Jede Datei trägt `version`; gültiges JSON falscher Form wird wie eine kaputte Datei beiseitegelegt; `setBoardPreferences` schreibt einmal.

## Abnahmekriterien

- [x] Je Punkt ein Test oder ein Fall in `fixtures/files/`.

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 1.
- 2026-12-09, umgesetzt (Branch `pol/dateien-29`), Kriterien noch nicht abgehakt. Je Punkt, erst nachgestellt (Test scheiterte vorher), dann behoben:
  1. **Wiederholen nur unter Windows.** Traf zu: `replaceWith` in `node-files/write.ts` und in `app-data/json-file.ts` wiederholte `EBUSY`/`EPERM`/`EACCES` auch unter Linux und macOS (zehn Versuche à 20 ms, 50 à 5 ms), wo es echte Absagen sind. Jetzt nur bei `platform.id === 'win32'`; `writeJsonFile` nimmt `{ retryBusy }`, der Adapter reicht es durch (die Datei läuft auch als Skript ohne `platform`). Das erneute Hashen je Versuch bleibt, weil es unter Windows gewollt ist (Änderung während des Wartens, Fall „merkt eine Änderung …“). Test: Fall „wiederholt unter Linux und macOS auch bei EBUSY … nicht“ in `fixtures/files/text-files.json`; die drei Windows-Fälle tragen `skipOn: linux, darwin`. Dazu `tests/unit/main/adapters/app-data/json-file-busy.test.ts`. Unter Windows nicht gelaufen (nur über CI belegt).
  2. **`.probe`-Dateien.** Traf zu mit einer Einschränkung: Eine `.probe`-Datei ist nicht Abfall, sondern der Eintrag selbst unter dem Probenamen (`probeMove` benennt um und zurück). Ein Absturz dazwischen lässt die Nutzerdatei dort liegen; Löschen wie bei den Temp-Dateien wäre Datenverlust. Aufgeräumt heißt darum zurückbenennen: `probeMove` benennt Proben im selben Ordner zurück, die älter als eine Stunde sind (Änderungszeit) und deren Name frei ist; frische (laufende Probe) und solche mit belegtem Namen bleiben. Test: `tests/unit/main/adapters/node-files/probe.test.ts`. Das greift nur, wenn später in demselben Ordner ein Eintrag geprobt wird (Löschen im Explorer); einen Start-Sweep der ganzen Umgebung gibt es nicht.
  3. **`deleteTemplate` mit Bedingung.** Traf zu: Version prüfen, dann `remove` ohne Bedingung. Der Port kannte `{ version }` nur bei `writeText`; `remove` bekommt `options.expect: { version }` (Antwort `changed`, Prüfen und Löschen unter der Sperre des Ziels, nur für normale Dateien). `deleteTemplate` reicht `expected` dorthin. Tests: Fall „remove mit version …“ in `fixtures/files/conformance-cases.json` und „deleteTemplate unter Wettlauf“ in `templates.test.ts`. Wie bei `writeText` schützt das nicht gegen ein fremdes Programm zwischen Prüfen und `unlink` selbst (kein atomares bedingtes Löschen im Dateisystem).
  4. **App-Daten.** (a) `version`: Traf zu, `version` stand nirgends in den geschriebenen Dateien. Der Adapter schreibt sie in jede Datei und nimmt sie beim Lesen weg. `environments.json` war eine Liste und kann sie nicht tragen: Sie wird jetzt `{ version, entries }`; die Liste der Fassung 1 wird beim Lesen als `entries` angenommen (E2E legt sie noch so an). Ein älteres Minimap liest die neue Form als leere Liste der zuletzt geöffneten Umgebungen: das ist beim Zurückgehen der Preis. (b) Falsche Form: Traf zu, eine Liste oder Zahl in `settings.json` wurde still als leeres Objekt überschrieben. Jetzt wird sie vor dem Schreiben wie eine kaputte Datei als `<name>.corrupt-<Zeit>` gesichert (Protokoll mit `reason: 'wrong-shape'`); Lesen rührt sie nicht an. (c) `setBoardPreferences` schrieb je Schlüssel (bis zu vier Schreibvorgänge je Änderung); jetzt ein `update`. Tests: `tests/unit/main/adapters/app-data/index.test.ts` (version in jeder Datei, Fassung 1, falsche Form) und `preferences.test.ts` („schreibt die Datei je Änderung einmal“); bestehende Tests, die Dateien direkt lesen, erwarten `version: 1`.
  Geprüft: `typecheck`, `lint`, `vitest run tests/unit/main`, `quality:change`. `npm run check` und E2E nicht gelaufen (Speicher).
- 2026-12-10, Nacharbeit zu Punkt 2 aus dem Spec-Review der Welle 1 (Datenverlust). `restoreProbes` prüfte mit `lstat`, ob der Name frei ist, und benannte dann mit `rename` zurück; unter POSIX überschreibt `rename` eine Datei, die dazwischen entstanden ist. Jetzt benennt `restoreProbe` in `node-files/entries.ts` ohne Überschreiben zurück, je nach Art der Probe (Proben können alles sein, was `probeMove` bekommt: Datei, Ordner, Verweis):
  - **Datei:** `link` auf den alten Namen (scheitert mit `EEXIST` an allem, was dort liegt), dann `unlink` der Probe. Ohne harte Verweise (FAT, exFAT, manche Netzlaufwerke) bleibt die Probe liegen: lieber nicht zurückbenennen als überschreiben. Scheitert nur das `unlink`, trägt die Datei beide Namen; nichts geht verloren, die Probe bleibt dann (Name belegt).
  - **Verweis:** neu angelegt mit `readlink` und `symlink` (scheitert ebenso an allem), dann `unlink`. `link` taugt hier nicht sicher: Ob es dem Verweis folgt, ist je System verschieden (POSIX lässt es offen). Unter Windows bleibt ein Verweis als Probe liegen (Art Datei/Ordner/Junction und Rechte für `symlink`).
  - **Ordner:** `link` geht nicht, ein atomares „Umbenennen ohne Ersetzen“ (`renameat2` mit `RENAME_NOREPLACE`) bietet Node nicht. Darum weiter `rename` nach der Prüfung. Verbleibende Lücke: Unter POSIX ersetzt `rename` eines Ordners nur einen **leeren** Ordner (bei Inhalt `ENOTEMPTY`, auf eine Datei `ENOTDIR`), unter Windows nichts. Verloren gehen kann also nur ein leerer Ordner, der genau zwischen Prüfen und Umbenennen entsteht, kein Inhalt.
  Tests in `tests/unit/main/adapters/node-files/probe.test.ts` (der Wettlauf ist über ein gemocktes `lstat` nachgestellt, das den Eintrag nach der Prüfung anlegt): „überschreibt nicht, was zwischen Prüfen und Zurückbenennen unter dem Namen entsteht“ und „legt einen Verweis als Probe neu an, ohne zu überschreiben …“ (nicht unter Windows) scheiterten beide mit dem alten Code (Gegenprobe mit `git show HEAD:…entries.ts`); dazu „benennt einen alten Ordner als Probe zurück, mit Inhalt“. Geprüft: `check:fast`, `lint`, `quality:change` gegen `feature/fundament` ohne neuen Befund.
- 2026-12-10, Abschluss Welle 1: `npm run check` grün (488 Testdateien, 5431 Tests), `npm run quality:change -- --base origin/feature/new-areas-codebase-quality-session-templates` ohne neuen Befund, `npm run test:e2e` grün (alle vier Stufen), CI auf PR 20 (Stand `82069c59`) grün unter Windows und macOS ([Prüfungen](https://github.com/MichaelKayos/Minimap/actions/runs/48430841464), [Electron E2E](https://github.com/MichaelKayos/Minimap/actions/runs/48430841478); unter macOS im zweiten Lauf, der erste scheiterte am Wackelfall aus terminal/31). Alle Kriterien abgehakt, in die Prüfspalte.
