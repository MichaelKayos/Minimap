---
stage: verify
---
# 56: Pfad-Enthaltensein: Windows-Faltung, fehlende Zeilen, Namensregeln

**Früher:** `technik/113`

**What to build:** `containsPath` faltet unter Windows mit `toLowerCase`. NTFS nutzt eine eigene Tabelle, sodass etwa `K` (U+212A) und `k` als gleich gelten, obwohl es zwei Ordner sind: dieselbe Art Lücke wie NFC/NFD in `22`. Dazu fehlen Zeilen in der Tabelle, und Namen aus dem Explorer werden nicht geprüft.

**Type:** task

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.2. Plan: [Fundament](../specs/fundament.md), Welle 2.

## Entwurf

- `src/shared/path-containment.ts:38`: nur ASCII falten (A bis Z) oder die Identität der Vorfahren vergleichen (Gerät und Inode bzw. Datei-ID). Ein Ordner mit eingeschalteter Groß-/Kleinschreibung wird nicht behandelt; festhalten, was gilt.
- macOS ist heute exakt in der Schreibung: für die Sicherheit richtig, aber `cwdMatches` kann Sessions verfehlen. Prüfen und entscheiden.
- Neue Zeilen in `path-containment.json`: `\\.\`, `\\?\Volume{…}`, Punkt oder Leerzeichen am Ende, `:` im Namen (Datenstrom), 8.3-Namen, bloßes `C:`, Trenner am Ende, `//` unter POSIX.
- Namensregeln in `resolve` für alle Einträge, nicht nur für Pfade des Boards (`shared/workflow/paths.ts:5-8`): kein `:` unter Windows, keine reservierten Namen, kein Punkt oder Leerzeichen am Ende. Sonst legt das Speichern von `a.md:x` unter Windows einen alternativen Datenstrom an.
- `O_NOFOLLOW` ist unter Windows `?? 0` (`read.ts:34`, `text-files.ts:81`): Der Schutz der letzten Komponente gilt nur unter POSIX. Unter `## Comments` festhalten, was unter Windows stattdessen schützt, oder ergänzen.

## Abnahmekriterien

- [x] Die Tabelle enthält die genannten Zeilen, und die Tests sind grün.
- [x] Test: `K` (U+212A) und `k` gelten unter `win32` nicht als derselbe Ordner.
- [x] Test: Ein Eintrag mit `:`, einem reservierten Namen oder Punkt am Ende wird unter `win32` abgewiesen.
- [x] Was unter Windows nicht geprüft werden konnte, steht unter `## Comments`.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.2.
- 2026-12-09, umgesetzt (Agent). Was gilt jetzt:
  - **Faltung unter Windows** (`src/shared/path-containment.ts`): `containsPath` faltet nur A bis Z (`foldAscii`) statt `toLowerCase`. `K` (U+212A) und `k`, `ẞ` und `ß` sind zwei Ordner. Nicht-ASCII-Schreibung (`Ä`/`ä`) gilt damit als zwei Ordner, obwohl NTFS sie gleich behandelt: ein Irrtum in die sichere Richtung (abgewiesen statt hinein). Den Vergleich über Datei-IDs der Vorfahren habe ich nicht gebaut, die Funktion bleibt rein.
  - **Ordner mit eingeschalteter Groß-/Kleinschreibung** (`fsutil file setCaseSensitiveInfo`): nicht behandelt. Dort gelten `Env` und `env` weiter als derselbe Ordner; so steht es am Doc-Kommentar von `containsPath`. Eine Lücke nur, wenn der Ordner über der Umgebung so markiert ist und ein Verweis auf den Nachbarn zeigt.
  - **Mehrdeutige Namen im Pfad** gelten unter Windows als draußen: `:` in einem Namen (Datenstrom, auch `::$INDEX_ALLOCATION`) und Punkt oder Leerzeichen am Ende (`.. ` könnte Win32 als `..` lesen).
  - **`\\?\Volume{…}`** wird jetzt als eigene Wurzel verstanden (gleiche Kennung: dasselbe Laufwerk). Gegen ein Laufwerk mit Buchstaben gilt es als draußen (ohne Dateisystem nicht zu klären). `\\.\` (Gerätepfad), bloßes `C:` und Kurznamen (8.3) gelten als draußen; `realpath` liefert lange Namen.
  - **macOS, entschieden:** `containsPath` bleibt exakt in der Schreibung (Sicherheit; es gibt auch APFS-Volumes mit Unterscheidung). `cwdMatches` faltet unter macOS zusätzlich A bis Z, damit eine Session, die unter anderer Schreibung gestartet wurde, nicht fehlt. Unter Linux und Windows unverändert (Windows faltet ohnehin). Nebenwirkung, in der Tabelle festgehalten: Weil `cwdMatches` NFC anwendet, wird `K` (U+212A) dort zu `K` und unter Windows wie `k` behandelt; das ist nur der nachsichtige Abgleich.
  - **Tabelle** (`fixtures/path-containment/path-containment.json`): neue Zeilen für `\\.\`, `\\?\Volume{…}`, Punkt und Leerzeichen am Ende, `:` im Namen, 8.3, bloßes `C:`, Trenner am Ende (posix und win32), `//` unter POSIX (Mitte, Anfang, mit `..`), Kelvin, `ẞ`/`ß`, `Ä`/`ä`; drei neue `cwdMatches`-Zeilen; neue Tabelle `entryNamesAllowed`.
  - **Namensregeln** (Abweichung vom Entwurf im Ort): `entryNamesAllowed(entry, platform)` in `src/shared/workflow/paths.ts` neben `FORBIDDEN` und `RESERVED`, damit dieselben Regeln wie für Board-Pfade gelten (`relativePath` nutzt jetzt denselben Helfer `isWindowsName`). Unter `win32` abgewiesen: alle Zeichen, die Windows verbietet (auch `:`), reservierte Namen, Punkt oder Leerzeichen am Ende; anderswo gilt jeder Name. `resolve` (`src/main/adapters/node-files/resolve.ts`) ruft es für jeden Eintrag vor allem anderen auf und liefert dann `{ kind: 'outside' }`: keine neue Art in `Resolved`, damit Explorer und Workflow (53 arbeitet dort) unberührt bleiben. Folge: Die Oberfläche meldet für `a.md:x` unter Windows „liegt außerhalb“, nicht „Name nicht erlaubt“. Eine eigene Meldung wäre ein Folgeticket.
  - **`O_NOFOLLOW` unter Windows:** schon erledigt, bevor dieses Ticket gebaut wurde. `src/main/adapters/node-files/no-follow.ts` (`openNoFollow`, Commit 62b41f5) prüft unter Windows vorher mit `lstat` auf einen Verweis und vergleicht danach `dev`/`ino` der geöffneten Datei mit dem `lstat`; mit `O_CREAT|O_EXCL` scheitert `open` ohnehin an allem Vorhandenen. Die Zeilen `read.ts:34` und `text-files.ts:81` aus dem Entwurf gibt es so nicht mehr. Ein Restfenster bleibt: Zwischen `lstat` und `open` folgt `open` einem dort eingesetzten Verweis, bevor der Vergleich ihn erkennt und abbricht (gelesen wird dann nichts; beide Aufrufer, `read.ts` und `write.ts`, öffnen nur zum Lesen). Nicht geändert, nur festgehalten.
  - **Nicht unter Windows geprüft:** Alle Windows-Fälle laufen als reine Unit-Tests auf Linux (`platform: 'win32'` in der Tabelle); kein echtes Windows-Dateisystem, kein NTFS, kein ReFS, keine Volumes ohne Buchstaben, keine Kurznamen, keine Ordner mit Groß-/Kleinschreibung. Ob `realpath` unter Windows für eine Umgebung auf einem Laufwerk ohne Buchstaben `\\?\Volume{…}` liefert und die Umgebung damit nutzbar bleibt, ist nicht geprüft. Die Verdrahtung in `resolve` ist nur unter Linux gelaufen (dort gilt jeder Name). Auch macOS nicht geprüft (Faltung in `cwdMatches` nur als Unit-Test).
  - **Prüfläufe:** `VITEST_MAX_WORKERS=1 npm run check` grün (Exit 0; fallow nur berichtend). `npm run quality:change -- --base feature/fundament`: „No issues in 6 changed files“, dead code 0, complexity 0, duplication 0.
