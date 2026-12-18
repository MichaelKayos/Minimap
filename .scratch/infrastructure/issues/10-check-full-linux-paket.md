---
stage: verify
---

# 10: `check:full` prüft das Linux-Paket

**Früher:** `technik/44`

**What to build:** `npm run check:full` baut und prüft nur das Windows-Paket (`build:win`, `check-win-package.mjs`, `smoke-win-package.mjs`).

**Type:** task

**Status:** ready-for-agent

## Hintergrund

`npm run check:full` baut und prüft nur das Windows-Paket (`build:win`, `check-win-package.mjs`, `smoke-win-package.mjs`). Für macOS (`install-app` baut und installiert nur) und Linux (`build:linux`) gibt es keine Prüfung, obwohl Minimap auf allen drei Systemen läuft.

## Ziel

`check:full` prüft das Paket des Systems, auf dem es läuft: Inhalt prüfen und ein kurzer Starttest, wie unter Windows. Dieses Ticket macht Linux; macOS folgt in 45.

## Abnahmekriterien

- [x] Paketprüfung und Starttest für Linux.
- [x] `check:full` wählt Paketbau, Prüfung und Starttest nach `process.platform`; unter Windows bleibt alles wie heute, unter macOS bleibt der Paketschritt aus, bis 45 ihn ergänzt.
- [x] Die README nennt, was `check:full` je System prüft.

## Comments

- Gefunden im Testlauf der Einrichtungs-Session am 2026-12-08.
- Triage 2026-12-08: aufgeteilt: dieses Ticket nur Linux (`ready-for-agent`, lässt sich hier bauen und prüfen), macOS in 11 (`ready-for-human`, braucht einen Mac). Typ `task` statt `bug`, weil es eine fehlende Prüfung ist, kein Fehler im Verhalten.
- Umgesetzt 2026-12-08: `scripts/check-linux-package.mjs` (läuft am Ende von `build:linux`, wie `check-win-package.mjs` in `build:win`): node-pty-Version wie in package.json, `pty.node` für linux-x64 außerhalb des asar-Archivs, keine Binärdateien von macOS oder Windows, ausführbares `minimap`, `app.asar`, Lizenzen, ausführbares AppImage. `scripts/smoke-linux-package.mjs`: startet `dist/linux-unpacked/minimap` mit frischem Profil und nachgebautem `claude`, öffnet eine Umgebung, liest die Zeile im angehängten Terminal, schließt die Fenster und prüft über /proc, dass kein Prozess bleibt. `--break-terminal` lässt ihn wie unter Windows scheitern (geprüft).
- `check:full` ruft nach E2E `scripts/check-package.mjs`, das nach `process.platform` wählt: Windows `build:win` + `smoke-win-package.mjs` (dieselben Schritte wie vorher), Linux `build:linux` + `smoke-linux-package.mjs`, macOS übersprungen mit Hinweis auf 45.
- Der gemeinsame Ablauf beider Starttests steht in `scripts/lib/smoke.mjs` und `scripts/lib/devtools.mjs`; `smoke-win-package.mjs` nutzt ihn jetzt auch. Unter Windows nicht gelaufen: Die Schritte sind dieselben, aber das Skript ist umgebaut (Prüfung: lädt und meldet die fehlende EXE). Zwei kleine Änderungen dort: Die App gilt auch nach einem Signal als beendet, und übrige Prozesse dürfen bis zu 5 s brauchen, bevor sie als übrig zählen.
- Linux-Eigenheiten des Starttests: Minimap sucht `claude` über eine Login-Shell; mit dem HOME des Nutzers fände sie das echte `claude` aus `~/.local/bin` statt des nachgebauten. Darum eigenes HOME und ZDOTDIR mit leeren Startdateien, und das nachgebaute `claude` mit festem node (nvm-node steht in der Login-Shell nicht sicher im PATH). Die App startet mit `--disable-gpu --disable-software-rasterizer`: Ohne WebGL zeichnet das Terminal im DOM, wo der Test die Zeile liest (`--disable-webgl` und `--disable-3d-apis` ließen WebGL an). Das Zeichnen mit WebGL prüft der Starttest damit nicht.
- Ohne Anzeige startet der Test sich unter `xvfb-run`; dieser Weg ist nicht geprüft (hier gibt es kein `xvfb-run`), ohne beides meldet er es klar. `xvfb-run` steht in `ignoreBinaries` von fallow.
- Geprüft hier: `node scripts/check-package.mjs` (Bau, Paketprüfung, Starttest) grün, `npm run check` grün. Ganz `check:full` nicht grün: Die E2E-Stufe „real“ scheitert auf diesem Rechner schon ohne diese Änderung, vermutlich aus demselben Grund (echtes `claude` über die Login-Shell); eigenes Ticket wert.
- README (de, en), `docs/electron-testing.md` und `CLAUDE.md` nennen, was `check:full` je System prüft.

