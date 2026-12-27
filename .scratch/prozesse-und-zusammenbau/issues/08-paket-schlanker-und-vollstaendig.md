# 08: Paket schlanker und vollständig

**Früher:** `infrastructure/05`, davor `technik/29`, davor `feinschliff/22`

**What to build:** Das Windows-Paket enthält nichts doppelt, trägt die richtigen Angaben, liefert die Lizenz der Schrift mit, und ein Skript startet es einmal wirklich. Befunde Q9, Q13, Q14.

1. **Nichts doppelt** (Q13): Pakete, die Vite schon in `out/renderer` bündelt (`vue`, `pinia`, `@xterm/*`, `shiki`, `markdown-it`, `pele`), ziehen nach `devDependencies`. Vorher prüfen, dass der Hauptprozess keines davon zur Laufzeit lädt.
2. **`node-pty` im Paket** (Q13): ohne `*.pdb`, ohne Tests und Quell-Karten, ohne fremde `prebuilds`, ConPTY nur einmal. Über `files` in `electron-builder.yml`. Der Kommentar dort, die Liste je Plattform „ersetze“ die allgemeine, wird berichtigt: Die Listen werden zusammengeführt.
3. **Angaben:** `author` in `package.json`, damit die EXE nicht „GitHub, Inc.“ als Firma trägt. `app.setAppUserModelId` passend zur `appId`, damit Taskleiste und Blinken aus Ticket architecture/05 dem richtigen Programm gehören.
4. **Lizenzen** (Q14): `CascadiaMono-OFL.txt` liegt im Paket (`extraResources`). Eine Datei mit den Lizenzen der gebündelten Pakete wird beim Bauen erzeugt.
5. **Paket einmal starten** (Q9, Architektur-Plan 6.5): `scripts/smoke-win-package.mjs` startet `dist/win-unpacked/Minimap.exe` mit frischem Profil und dem Fake-`claude` im Pfad, wartet auf das Fenster, öffnet eine Umgebung, hängt ein Terminal an, liest eine Zeile Ausgabe, beendet die App und prüft, dass kein Prozess bleibt. Teil von `check:full`.

**Blocked by:** quality/04

**Status:** ready-for-human — Luis startet `dist\win-unpacked\Minimap.exe` per Doppelklick im Explorer und öffnet eine Session

- [x] Größe von `dist/win-unpacked` und von `app.asar` vorher und nachher unter „Comments“
- [ ] `npm run build:win` grün, die App startet aus dem Explorer und zeigt eine Session mit echtem `claude`
- [x] Eigenschaften der EXE zeigen den gesetzten Namen
- [x] Lizenz der Schrift und die Lizenz-Datei liegen im Paket
- [x] `node scripts/smoke-win-package.mjs` ist grün und scheitert, wenn das Terminal nicht aufgeht (einmal mit Absicht ausgelöst)
- [x] `npm run install-app` unter macOS nicht geprüft: steht unter „Comments“, die Liste der Dateien für macOS ist unverändert

## Comments

- Größe (2026-12-04, electron-builder 26.18.0): `dist/win-unpacked` vorher 423 MB, nachher 380,9 MB; `app.asar` vorher 62,9 MB, nachher 22 MB. „Vorher“ ist das Paket von 06:56 desselben Tages, vor Ticket 18.
- Abweichung vom Ticket, Punkt 2: Die Liste je Plattform **ersetzt** die allgemeine, sie wird nicht zusammengeführt. Gemessen: Mit einer `win.files`-Liste nur aus Ausschlüssen kam das ganze Repository ins Paket (`src`, `.scratch`, `out-e2e`, `artifacts`, 74,6 MB). Darum steht unter `win` wieder die volle Liste, und der Kommentar in `electron-builder.yml` sagt das jetzt mit Beleg. Folge für macOS: `mac.files` besteht nur aus einem Ausschluss und bringt damit vermutlich ebenfalls das ganze Repository ins Paket. Nach Vorgabe bleibt die macOS-Liste unverändert; **Luis prüft auf einem Mac** mit `npm run install-app`, was im Paket liegt, und ergänzt dort `out/**` und `package.json`.
- Laufzeit-Pakete: Der Hauptprozess lädt nur `@anthropic-ai/claude-agent-sdk`, `chokidar`, `node-pty` und `valibot` (Suche in `out/main` und `out/preload` nach `require`/`import`). `vue`, `pinia`, `@xterm/*`, `shiki`, `markdown-it`, `pele` stehen jetzt in `devDependencies`; der Lockfile ändert nur die `dev`-Marken.
- node-pty im Paket: nur noch `lib`, `LICENSE`, `package.json` und `prebuilds/win32-x64` (ConPTY einmal; `build/Release/conpty` fällt weg, geladen wird es neben `conpty.node`). Keine `*.pdb`, Quell-Karten, Tests, Linux- oder macOS-Prebuilds.
- Angaben: `author: "Minimap"` (die EXE zeigt Firma, Produkt und Beschreibung „Minimap“, gelesen mit `VersionInfo`). `app.setAppUserModelId('local.minimap')` in `src/main/index.ts`, nur unter Windows.
- Lizenzen: `scripts/licenses.mjs` läuft in `build:win` und legt `CascadiaMono-OFL.txt` und `THIRD-PARTY-LICENSES.txt` (89 Pakete: Laufzeit und Oberfläche samt Abhängigkeiten) nach `build/licenses`; im Paket unter `resources/licenses`. `build/licenses/` ist in `.gitignore`.
- `scripts/smoke-win-package.mjs`: frisches Profil (`--user-data-dir`), nachgebautes `claude.cmd` wie von npm, `CLAUDE_CONFIG_DIR` leer. Öffnet die Umgebung über die Brücke der Startseite, wartet auf die Zeile im Terminal einer Kachel, schließt die Fenster, prüft, dass weder Minimap noch das nachgebaute `claude` weiterläuft. Grün; mit `--break-terminal` (das nachgebaute `attach` endet sofort) scheitert es mit „Das Terminal zeigt … nicht“. Teil von `check:full`.
- Offen: „startet aus dem Explorer und zeigt eine Session mit echtem `claude`“. Für den Explorer fehlt mir der Zugriff; **Luis** startet `dist\win-unpacked\Minimap.exe` per Doppelklick und öffnet eine Session. Der Start des Pakets mit echtem `claude` folgt in Ticket infrastructure/24.
- macOS: `npm run install-app` nicht geprüft (kein Mac), `mac.files` unverändert.
- Nachtrag 4. Dezember 2026 (Feinschliff 24): `npm run build:win` grün; das Paket lief für die Messungen mit echtem `claude` und bis zu zehn Sessions (einmal ohne Neustart von 15:49 bis zum Ende der Messung), gestartet mit `Start-Process` und bereinigter Umgebung (wie aus dem Explorer, aber nicht aus dem Explorer). Offen bleibt nur der Doppelklick im Explorer, darum `ready-for-human`.
- Gebündelt (6. Dezember 2026): Die Prüfung unter Windows ist Teil der [Windows-Abnahme in einer Sitzung](../../testarchitektur/issues/09-windows-abnahme-in-einer-sitzung.md) und wird hier abgehakt.
