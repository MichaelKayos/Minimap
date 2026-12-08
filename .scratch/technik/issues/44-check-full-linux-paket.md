# 44: `check:full` prüft das Linux-Paket

**What to build:** `npm run check:full` baut und prüft nur das Windows-Paket (`build:win`, `check-win-package.mjs`, `smoke-win-package.mjs`).

**Type:** task

**Status:** ready-for-agent

## Hintergrund

`npm run check:full` baut und prüft nur das Windows-Paket (`build:win`, `check-win-package.mjs`, `smoke-win-package.mjs`). Für macOS (`install-app` baut und installiert nur) und Linux (`build:linux`) gibt es keine Prüfung, obwohl Minimap auf allen drei Systemen läuft.

## Ziel

`check:full` prüft das Paket des Systems, auf dem es läuft: Inhalt prüfen und ein kurzer Starttest, wie unter Windows. Dieses Ticket macht Linux; macOS folgt in 45.

## Abnahmekriterien

- [ ] Paketprüfung und Starttest für Linux.
- [ ] `check:full` wählt Paketbau, Prüfung und Starttest nach `process.platform`; unter Windows bleibt alles wie heute, unter macOS bleibt der Paketschritt aus, bis 45 ihn ergänzt.
- [ ] Die README nennt, was `check:full` je System prüft.

## Comments

- Gefunden im Testlauf der Einrichtungs-Session am 2026-12-08.
- Triage 2026-12-08: aufgeteilt: dieses Ticket nur Linux (`ready-for-agent`, lässt sich hier bauen und prüfen), macOS in technik/45 (`ready-for-human`, braucht einen Mac). Typ `task` statt `bug`, weil es eine fehlende Prüfung ist, kein Fehler im Verhalten.
