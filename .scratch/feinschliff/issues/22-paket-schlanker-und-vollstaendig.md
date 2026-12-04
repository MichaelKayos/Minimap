# 22: Paket schlanker und vollständig

**What to build:** Das Windows-Paket enthält nichts doppelt, trägt die richtigen Angaben, liefert die Lizenz der Schrift mit, und ein Skript startet es einmal wirklich. Befunde Q9, Q13, Q14.

1. **Nichts doppelt** (Q13): Pakete, die Vite schon in `out/renderer` bündelt (`vue`, `pinia`, `@xterm/*`, `shiki`, `markdown-it`, `pele`), ziehen nach `devDependencies`. Vorher prüfen, dass der Hauptprozess keines davon zur Laufzeit lädt.
2. **`node-pty` im Paket** (Q13): ohne `*.pdb`, ohne Tests und Quell-Karten, ohne fremde `prebuilds`, ConPTY nur einmal. Über `files` in `electron-builder.yml`. Der Kommentar dort, die Liste je Plattform „ersetze“ die allgemeine, wird berichtigt: Die Listen werden zusammengeführt.
3. **Angaben:** `author` in `package.json`, damit die EXE nicht „GitHub, Inc.“ als Firma trägt. `app.setAppUserModelId` passend zur `appId`, damit Taskleiste und Blinken aus Ticket 14 dem richtigen Programm gehören.
4. **Lizenzen** (Q14): `CascadiaMono-OFL.txt` liegt im Paket (`extraResources`). Eine Datei mit den Lizenzen der gebündelten Pakete wird beim Bauen erzeugt.
5. **Paket einmal starten** (Q9, Architektur-Plan 6.5): `scripts/smoke-win-package.mjs` startet `dist/win-unpacked/Minimap.exe` mit frischem Profil und dem Fake-`claude` im Pfad, wartet auf das Fenster, öffnet eine Umgebung, hängt ein Terminal an, liest eine Zeile Ausgabe, beendet die App und prüft, dass kein Prozess bleibt. Teil von `check:full`.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] Größe von `dist/win-unpacked` und von `app.asar` vorher und nachher unter „Comments“
- [ ] `npm run build:win` grün, die App startet aus dem Explorer und zeigt eine Session mit echtem `claude`
- [ ] Eigenschaften der EXE zeigen den gesetzten Namen
- [ ] Lizenz der Schrift und die Lizenz-Datei liegen im Paket
- [ ] `node scripts/smoke-win-package.mjs` ist grün und scheitert, wenn das Terminal nicht aufgeht (einmal mit Absicht ausgelöst)
- [ ] `npm run install-app` unter macOS nicht geprüft: steht unter „Comments“, die Liste der Dateien für macOS ist unverändert

## Comments

