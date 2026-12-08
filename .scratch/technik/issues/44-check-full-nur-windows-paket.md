# 44: `check:full` prüft das Paket nur unter Windows

**What to build:** `npm run check:full` baut und prüft nur das Windows-Paket (`build:win`, `check-win-package.mjs`, `smoke-win-package.mjs`).

**Type:** bug

**Status:** needs-triage

## Was passiert

`npm run check:full` baut und prüft nur das Windows-Paket (`build:win`, `check-win-package.mjs`, `smoke-win-package.mjs`). Für macOS (`install-app` baut und installiert nur) und Linux (`build:linux`) gibt es keine Prüfung, obwohl Minimap auf allen drei Systemen läuft.

## Was passieren sollte

`check:full` (oder je System ein Gegenstück) prüft das Paket des Systems, auf dem es läuft: Inhalt prüfen und ein kurzer Starttest, wie unter Windows.

## Abnahmekriterien

- [ ] Paketprüfung und Starttest für macOS.
- [ ] Paketprüfung und Starttest für Linux.
- [ ] `check:full` wählt sie nach `process.platform`; die README nennt sie.

## Comments

- Gefunden im Testlauf der Einrichtungs-Session am 2026-12-08.
