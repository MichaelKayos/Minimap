---
title: "Updates"
description: "Minimap erkennt ein neues Release auf GitHub und aktualisiert sich selbst, ohne laufende Sessions zu gefährden."
epic: "releasing-and-publishing"
---

# Updates

Wird auf GitHub ein neues Release von Minimap veröffentlicht, erfährt die installierte App davon und kann sich selbst aktualisieren. Heute gibt es keine Aktualisierung aus der App: Updates gehen nur von Hand (`git pull`, `npm run install-app`, siehe `infrastructure/01`).

## Ausgangslage

- Pakete: electron-builder 27 (`electron-builder.yml`), macOS arm64 als `dir`-Ziel (keine `.dmg`, keine `.zip`), Windows x64 als `--dir`, Linux als `dir` und AppImage. Alle Builds mit `--publish never`.
- Signieren: macOS ad hoc, ohne Hardened Runtime und Notarisierung; Windows unsigniert. Die Entscheidung steht in `security/05` aus; bis dahin gilt unter macOS nur der Hinweis (Entscheidung 2).
- Veröffentlichung: `release/02` (Pakete auf GitHub Releases mit SHA256) und `release/01` (Release-Stand) sind offen.
- Version: `package.json` trägt `0.1.0`; es gibt noch keine Tags und keine Releases.

## Entscheidungen

Aus dem Grilling ([01](issues/01-grilling-updates.md)), Runde 1, 2026-12-12.

1. **Umfang.** Die App lädt ein Update im Hintergrund und installiert es beim Neustart. Sie startet nie von selbst neu.
2. **macOS ohne Entwicklerkonto.** Squirrel.Mac verlangt dieselbe Signatur wie die installierte App; ad hoc signiert scheitert das. Solange `security/05` nicht anders entscheidet, bleibt macOS ad hoc und bekommt nur den Hinweis auf die neue Version mit Link zum Release. Windows und Linux (AppImage) aktualisieren sich selbst. Mit Developer ID bekommt macOS denselben Weg. Kein eigener Updater, der die `.app` tauscht.
3. **Mechanismus.** `electron-updater` mit dem GitHub-Provider. Jeder Release-Build legt `latest*.yml` und Blockmaps ans Release. Die Ziele ändern sich: Windows bekommt einen NSIS-Installer, macOS eine `.zip`, Linux behält das AppImage.
4. **Kanal.** Angeboten werden nur volle GitHub-Releases; Vorabversionen nur mit einer Einstellung „Vorabversionen einbeziehen“. Das erste öffentliche Release (Early Access, `release/01`) erscheint darum als volles Release mit „Early Access“ im Titel, nicht als Pre-release.
5. **Wann prüfen.** Beim Start und danach alle 6 Stunden, dazu „Nach Updates suchen …“ im App-Menü. Das automatische Prüfen lässt sich abschalten (jede Prüfung fragt GitHub an); voreingestellt ist es an.
6. **Anzeige.** Ein ruhiger Eintrag mit Wort und Version („Update bereit · 0.2.0“), ein Klick zeigt Details und Release-Notes. Keine Systembenachrichtigung, kein Dialog.
7. **Installieren bei laufender Arbeit.** Das Update installiert sich beim nächsten normalen Beenden (`autoInstallOnAppQuit`) oder sofort über „Neu starten und aktualisieren“. Dieser Knopf geht durch die vorhandene Rückfrage beim Beenden: laufende Sessions und Terminals mit Status als Wort, Abbrechen möglich.

Runde 2, 2026-12-12.

8. **Release-Build.** Ein GitHub-Actions-Workflow startet bei einem Tag `v*`, baut macOS, Windows und Linux parallel und lädt Pakete, `latest*.yml` und Blockmaps als **Entwurf** eines Releases hoch. Veröffentlicht wird der Entwurf von Hand. Der Workflow bricht ab, wenn Tag und Version in `package.json` nicht übereinstimmen. *Geändert im Grilling [release-workflow/01](../release-workflow/issues/01-grilling-release-workflow.md), 2026-12-15: Der Workflow startet nur von Hand und legt den Tag selbst an, siehe [Release-Workflow](../release-workflow/spec.md).*
9. **Eigenes Feature „Release-Workflow“.** Release-Workflow und Regeln für Version und Tag sind ein eigenes Feature im Epic `releasing-and-publishing`. „Updates“ deckt nur ab, was die App tut, und seine Tickets warten auf dieses Feature. `release/02` verweist darauf; der Bereich `release` bleibt im Epic `early-access-release`.
10. **Windows-Installer.** NSIS, pro Benutzer (`%LOCALAPPDATA%`), One-Click, ohne Administratorrechte. So installieren sich Updates ohne UAC-Abfrage. Unsigniert warnt SmartScreen bei der ersten Installation.
11. **Einstellungen.** „Automatisch nach Updates suchen“ und „Vorabversionen einbeziehen“ sind Häkchen im App-Menü neben „Nach Updates suchen …“, gespeichert in `settings.json`. Kein Einstellungsfenster.
12. **Release-Notes.** Die Details zeigen den Text des GitHub-Releases über die vorhandene Markdown-Vorschau (bereinigt, Links öffnen im Browser) und einen Link zur Release-Seite. Unter macOS (nur Hinweis) steht dort der Download-Link.
13. **Fehler.** Eine automatische Prüfung, die scheitert (offline, GitHub nicht erreichbar oder begrenzt), bleibt still. Eine Prüfung von Hand und die Details zeigen den Zustand als Wort („Update gescheitert: Download unvollständig“) mit „Erneut versuchen“. Ein beschädigter Download wird verworfen und nie installiert. Alles steht im Protokoll der App.
14. **Nur Release-Builds prüfen.** Der Updater ist nur in Paketen aus dem Release-Workflow an, über eine Kennung beim Bauen. `npm run dev`, `npm run install-app` und lokale `build:*` prüfen nicht; „Über Minimap“ zeigt dort „Updates: aus (lokaler Build)“.
15. **Kein Überspringen, kein Downgrade, nur AppImage.** Kein „Diese Version überspringen“, kein Zurückgehen auf eine ältere Version. Unter Linux aktualisiert sich nur das AppImage; liegt es in einem Ordner ohne Schreibrecht, gilt der Hinweis-Weg wie unter macOS. Keine `.deb`/`.rpm`.

Runde 3, 2026-12-12.

16. **Release-Workflow getrennt.** Versionsschema, Changelog und Secrets klärt das Feature [Release-Workflow](../release-workflow/spec.md) in seinem eigenen Grilling ([release-workflow/01](../release-workflow/issues/01-grilling-release-workflow.md)).
17. **Kein Clickdummy.** Der Update-Eintrag folgt den vorhandenen Einträgen im Kopf und dem Design-System.
18. **ADR.** [ADR 0020](../../docs/adr/0020-selbst-aktualisieren-mit-electron-updater.md) hält Mechanismus und den macOS-Weg fest.

## Tickets

| # | Typ | Inhalt | Wartet auf |
|---|---|---|---|
| [02](issues/02-pakete-mit-update-feed.md) | task | Pakete mit Update-Feed und Release-Kennung | release-workflow/01 |
| [03](issues/03-update-logik-im-hauptprozess.md) | task | Update-Logik im Hauptprozess | 02 |
| [04](issues/04-app-menue-und-ueber-minimap.md) | task | App-Menü und „Über Minimap“ | 03 |
| [05](issues/05-update-eintrag-und-details.md) | task | Update-Eintrag im Kopf und Details | 03 |
| [06](issues/06-e2e-update-gegen-lokalen-feed.md) | task | E2E gegen einen lokalen Feed | 03, 05 |
| [07](issues/07-pruefung-mit-echtem-release.md) | review | Prüfung mit einem echten Release | 04, 05, 06, release-workflow/01 |
