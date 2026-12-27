# 10: Linux-Paket prüfen und in den Desktop einbinden

**Früher:** `infrastructure/09`, davor `technik/40`

**What to build:** Das Paket aus `npm run build:linux` enthält nur, was es braucht, ein Skript startet es einmal wirklich, und der Desktop ordnet das Fenster dem Starter zu.

**Type:** task

**Status:** ready-for-agent

## Herkunft

- `npm run build:linux` meldet: „Without desktopName … desktop environments may not link running windows to this .desktop entry“. `desktopName` in `package.json` und `linux.syncDesktopName` fehlen.
- Für Windows prüft `scripts/check-win-package.mjs` den Inhalt und `scripts/smoke-win-package.mjs` startet das Paket mit nachgebautem `claude`. Für Linux gibt es beides nicht.
- `linux.files` in `electron-builder.yml` schließt die Prebuilds anderer Systeme nicht so aus wie `win.files` (nur Tests, Quellen und `build/`).
- Ob das AppImage ohne FUSE startet und ob `chrome-sandbox` im Ordner `linux-unpacked` die Rechte hat, die Electron verlangt, ist nicht geprüft. Die README sagt nicht, wie man das Paket startet oder in das Menü bringt.

## Abnahmekriterien

- [ ] `desktopName` gesetzt; unter GNOME (oder der Referenz aus 37) gehört das laufende Fenster zum Starter, mit Symbol
- [x] `scripts/check-linux-package.mjs` läuft in `build:linux` und prüft: keine Prebuilds für macOS und Windows, keine Quellen und Tests von node-pty, Lizenzen unter `resources/licenses`
- [x] `scripts/smoke-linux-package.mjs` startet das Paket mit frischem Profil und nachgebautem `claude`, wartet auf die Zeile im Terminal einer Kachel und prüft, dass danach kein Prozess übrig bleibt
- [ ] Start von AppImage und Ordner ohne `--no-sandbox` geprüft; was nötig ist (FUSE, Rechte von `chrome-sandbox`), steht in der README, deutsch und englisch

## Comments
- Review 8. Dezember 2026: Kriterien 2 und 3 sind mit `10` (`ecfb0a2`) umgesetzt: `check-linux-package.mjs` läuft am Ende von `build:linux` (prüft pty.node für linux-x64, keine Prebuilds anderer Systeme, ausführbares Programm, Lizenzen unter `resources/licenses`, AppImage), `linux.fileOptions.files` in `electron-builder.yml` schließt node-pty-Quellen und Tests aus; `smoke-linux-package.mjs` startet mit frischem Profil und nachgebautem `claude` und prüft, dass kein Prozess bleibt. Offen: `desktopName` und `linux.syncDesktopName` fehlen weiterhin in `package.json` und `electron-builder.yml` (Kriterium 1); Start ohne `--no-sandbox` und README-Hinweise zu FUSE und `chrome-sandbox` (Kriterium 4) sind nicht umgesetzt.
