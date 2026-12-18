---
description: "Wie kommt die Electron-App auf den Mac (Paketierung, Signierung, Updates), und was prüft sie beim Start?"
---

# 01: Installation und Start auf dem eigenen Mac

**Früher:** `technik/02`, davor `session-app/10`

Map: [Session-App](../../sessions/specs/session-app-map.md)

**Type:** grilling

**Status:** resolved

**Blocked by:** architecture/03

## Question

Wie kommt die Electron-App (siehe [Technik festlegen](../../architecture/issues/01-technik-festlegen.md)) auf den eigenen Mac, und was prüft sie beim Start?

Zu klären:
- Paketierung (z. B. electron-builder) und Signierung: ohne Apple-Entwicklerkonto unsigniert und per Rechtsklick „Öffnen“, oder signiert?
- Updates: von Hand neu bauen, oder automatisch?
- Voraussetzungen beim Start: Ist `claude` in der Login-Shell vorhanden, und ist die Version neu genug für `claude agents --json` und `claude attach`? Was zeigt die App, wenn nicht?
- Was muss für den späteren Windows-Port schon jetzt beachtet werden?

## Answer

- **Name:** Die App heißt **Minimap** (Anspielung auf die kleine Übersichtskarte in Spielen). So heißt sie in `/Applications` und im Dock. Vorerst bleibt das Standard-Symbol von Electron, ein eigenes Symbol kommt später.
- **Paketierung:** electron-builder baut eine `.app` nur für Apple Silicon (arm64). Es gibt keine `.dmg`. Ein Skript kopiert die fertige App nach `/Applications`.
- **Signierung:** nur ad-hoc. Kein Apple-Entwicklerkonto, keine Notarisierung. Da die App lokal gebaut und nicht heruntergeladen wird, bekommt sie keine Quarantäne-Markierung, und Gatekeeper fragt nicht nach.
- **Updates:** nur von Hand: `git pull`, danach `npm run install-app` (baut neu und ersetzt die App in `/Applications`). Kein Auto-Update.
- **Prüfung beim Start:** Es gibt keinen Vergleich mit einer Mindestversion, weil keine saubere Mindestversion belegt ist. Stattdessen probiert die App in der Login-Shell die Funktionen aus: `command -v claude`, `claude agents --json` und `claude attach --help`. Schlägt etwas fehl, zeigt sie eine Hinweisseite: was fehlt, der Befehl zum Installieren oder Aktualisieren und ein Knopf „Erneut prüfen“. Bis dahin ist die App gesperrt. Stand der Prüfung: auf diesem Mac läuft `claude` 2.1.326 aus `/opt/homebrew/bin`.
- **Windows später:** In v1 gibt es einen kleinen Baustein „Plattform“. Er kapselt die Login-Shell (macOS `zsh -l`, später PowerShell), den Pfad zu `~/.claude` und die Tastenkürzel (Cmd/Strg). Sonst nutzt der Code `path` und `os.homedir()` statt fester Pfade. Einen Windows-Build gibt es in v1 nicht.
