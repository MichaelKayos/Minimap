---
title: "Prozesse und Zusammenbau"
description: "Prozessmodell, Einstieg und Zusammenbau des Hauptprozesses, Fenster, Start und Beenden sowie Build und Paket als ein Baustein der Architektur."
epic: "software-design"
---

# Prozesse und Zusammenbau

Teil des Epics „Software Design“. Der Baustein beschreibt, welche Prozesse Minimap startet, wie der Hauptprozess aus seinen Teilen entsteht, wie Fenster laden, wie die App startet und endet und wie aus dem Code ein Paket wird.

## Zweck

Ein Ort, an dem man sieht, wer wen baut und wer wann endet. Wer hier arbeitet, ändert die Reihenfolge des Starts, die Liste der Ressourcen, die Fenster, das Menü, das Protokoll oder die Build-Konfiguration.

## Umfang

- Einstieg `src/main/index.ts` und Zusammenbau `src/main/app/` (`compose.ts`, `host-parts.ts`, `app-parts.ts`, die `*-parts.ts`, `lifecycle.ts`, `quit-flow.ts`, `quit-drain.ts`, `window-lifecycle.ts`, `start-failure.ts`)
- `src/main/lifecycle/` (Besitz-Primitiv `Scope`, `disposeAll`)
- `src/main/windows/`, `src/main/quit/`, `src/main/page/`, `src/main/menu/`, `src/main/diagnostics/`
- `src/preload/` (nur als Prozess; der Vertrag darin gehört zu „Vertrag und IPC“)
- Build: `electron.vite.config.ts`, `electron-builder.yml` (Fuses, Dateilisten, Zusatzdateien), Bauskripte unter `scripts/package/`
- Prozessmodell: Hauptprozess, Preload, Oberfläche je Fenster, Utility-Prozess (PTY-Helfer unter Windows), Hilfsprozesse (`minimap-inbox`, Studio-Werkzeug, Crashpad)

## Abgrenzung

- **Vertrag und IPC** (`vertrag-und-ipc`): Router, Routen, `createApi`, Transport im Preload. Hier nur, dass `compose` den Router baut und `routeAll` aufruft.
- **Kern, Ports und Adapter** (`kern-und-ports`): Ports und Adapter selbst. Hier nur, welche Adapter `host-parts.ts` wählt.
- **Agenten-Anbindung** (`agenten-anbindung`): Sessions, Terminals, PTY-Helfer, Inbox, Studio-Werkzeug als Fachlogik. Hier nur ihr Platz im Prozessmodell und im Zusammenbau.
- **Oberflächen-Architektur** (`oberflaechen-architektur`): Ladeschritte im Renderer (`useWindowStart`, `useProjectStart`).
- **Daten und Persistenz** (`daten-und-persistenz`): `userData`, Protokollordner als Speicherort, Migration der Sessions.
- **Testarchitektur** (`testarchitektur`): fallow, ESLint, CI und E2E-Bau als Werkzeuge. Hier nur die Regeln, die diesen Baustein schützen.

## Karte

- [specs/karte.md](specs/karte.md): Verantwortung, Aufbau, Schnittstellen, Abläufe, Regeln, Kennzahlen, Schulden, laufende Änderungen und bestehende Tickets.

## Verwandt

- ADR: [0001](../../docs/adr/0001-electron-statt-tauri.md), [0008](../../docs/adr/0008-ein-pty-helfer-fuer-alle-terminals-unter-windows.md), [0011](../../docs/adr/0011-rueckfragen-in-der-oberflaeche-statt-als-systemmeldung.md), [0012](../../docs/adr/0012-eigener-fensterrahmen-mit-titlebaroverlay.md), [0013](../../docs/adr/0013-electron-builder-27-alpha-im-paketweg.md), [0015](../../docs/adr/0015-hauptprozess-als-duenne-schicht.md), [0024](../../docs/adr/0024-ein-vertrag-ueber-jede-verbindung-kein-daemon.md), [0025](../../docs/adr/0025-schliessen-legt-das-fenster-in-den-tray.md)
- Doku: [docs/architecture.md](../../docs/architecture.md) (Schichten, Richtung → Werkzeug, Ladeschritte je Fenster), [docs/twelve-factor.md](../../docs/twelve-factor.md) (Protokoll, Umgebungsvariablen)
- Rezepte: [Port mit Adapter](../../docs/howto/port-mit-adapter.md), [Menübefehl mit Kürzel](../../docs/howto/menuebefehl-mit-kuerzel.md), [Dialog](../../docs/howto/dialog.md), [Neues beobachtetes Ding](../../docs/howto/beobachtetes-ding.md), [Live-Prüfung](../../docs/howto/live-pruefung.md)

## Wie man hier eine Verbesserungs-Session startet

Zuerst `specs/karte.md` lesen, vor allem „Regeln und Leitplanken“ und „Was PR #49 gebracht hat“: PR #49 (gemergt in 94b02eb4a) hat `compose.ts`, `index.ts` und `page/` stark geändert. Dann ein Ticket aus `issues/` wählen. Es gelten `npm run check` und `npm run quality:change`; für Start, Beenden und Fenster zusätzlich die Tests unter `tests/unit/main/app/` und `npm run test:e2e:kern`.

## Integration von App, Kern und Erweiterungen

[Gemeinsamer Implementierungsplan und Reihenfolge](../architecture/specs/plugin-app-core.md) · [Architekturreview](../architecture/research/plugin-app-core/README.md)

- [13 · Ausgangsstand der Ereignisintegration prüfen](issues/13-ereignisstand.md)
- [14 · Korrigierte Stände für die Zusammenführung festlegen](issues/14-integrationsbasis.md)
- [15 · Kern-Plugins nur benötigte Ports übergeben](issues/15-plugin-kontext.md)
