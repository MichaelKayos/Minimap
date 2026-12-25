---
title: "Oberflächen-Architektur"
description: "Aufbau der Oberfläche unter src/renderer/src: Einstieg, Stores, Composables, Komponenten, reine Module, Design-System, Sprache und Ladeschritte."
epic: "software-design"
---

# Oberflächen-Architektur

Teil des Epics „Software Design“. Der Baustein ist die Oberfläche im Renderer-Prozess: Vue 3 mit Pinia, ohne Node und ohne Electron, mit dem Hauptprozess nur über `window.minimap` verbunden.

## Zweck

Die Oberfläche zeigt, was der Hauptprozess weiß, und schickt Wünsche zurück. Sie hält den Zustand des Fensters (Ansicht, Felder, Dialoge, Entwürfe), entscheidet über Darstellung, Text und Tasten und lädt in Schritten, die das Fenster sichtbar macht.

## Umfang

- `src/renderer/index.html`, `src/renderer/src/main.ts`, `src/renderer/src/App.vue`: Einstieg und Wurzel.
- `src/renderer/src/app/`: der eine Zugang zu `window.minimap`.
- `src/renderer/src/stores/`: Pinia-Stores, eine Datei je Store.
- `src/renderer/src/composables/`: `use…` und `create…` mit `vue`.
- `src/renderer/src/components/`: nur `.vue` und ihr CSS, je Bereich, dazu `ui/` und `dialogs/`.
- Reine Module je Bereich: `frame/`, `sessions/`, `workflow/`, `preview/`, `search/`, `terminal/`, `canvas/`, `explorer/`, `git-bar/`, `agent-inbox/`, `workflows/`, `studio/`, `browser/`, `autopilot/`, `system-monitor/`, `setup/`, `settings/`, `start/`; ohne Komponenten `errors/`, `menus/`, `util/`.
- `src/renderer/src/styles/` und `styles.css`: das Design-System; `assets/`: Schriften.
- Sprache in der Oberfläche: `composables/use-i18n.ts`, `composables/use-follow-language.ts` (der Katalog selbst liegt in `src/shared/i18n/`).
- Ladeschritte im Renderer: `composables/use-load-plan.ts`, `use-window-start.ts`, `use-project-start.ts`, `use-environment-lifecycle.ts`, `stores/project-start.ts`, `stores/startup.ts`.
- Clickdummy-Werkbank: `scripts/clickdummy/` (Werkzeug, kein Teil der App).

## Abgrenzung

- **Vertrag und IPC** (`vertrag-und-ipc`): besitzt `src/shared/contract`, den Preload und `createApi`. Hier beginnt der Baustein bei `app/api.ts` und endet an den Aufrufen `api.*`.
- **Geteilte Domänenlogik** (`geteilte-domaene`): Entscheidungen über die Daten selbst (Ticket, Session, Datei) und der Sprachkatalog in `src/shared/`. Hier bleibt nur, was die Oberfläche zeigt oder anbietet.
- **Agenten-Anbindung** (`agenten-anbindung`): PTY, Sessions und Anbieter im Hauptprozess. Die Terminals in der Oberfläche (xterm, `TerminalView`, Store `terminal-connections`) gehören hierher.
- **Prozesse und Zusammenbau** (`prozesse-und-zusammenbau`): Fenster, Ladeschritte des Hauptprozesses, Build mit electron-vite. Hier nur, was nach dem Laden der Seite geschieht.
- **Daten und Persistenz** (`daten-und-persistenz`): wo gemerkter Zustand liegt. Die Oberfläche speichert nur über `api.*`, nie in `localStorage`.
- **Testarchitektur** (`testarchitektur`): Vitest-Projekte, Fake-API, Lint-Regeln und E2E. Hier stehen nur die Regeln, die die Oberfläche betreffen, mit Verweis.

## Karte und Pläne

- [Karte des Bausteins](specs/karte.md)
- [App-Rahmen als reine Hülle](specs/app-rahmen-als-huelle.md): Der Rahmen kennt nur Regionen und Register; Kernbereiche melden sich als feste Kern-Erweiterungen an, Ansichten lassen sich je Typ ersetzen.
- [Komponenten-Bibliothek des Rahmens](specs/komponenten-bibliothek.md): Basis-Komponenten und Dienste für Dialoge, Hinweise und Fehler, die der Rahmen den Erweiterungen herausgibt; Nuxt UI als Vorbild.

Verwandte Entscheidungen: [ADR 0005](../../docs/adr/0005-eigener-katalog-statt-vue-i18n.md) (eigener Katalog), [ADR 0009](../../docs/adr/0009-vue-flow-fuer-canvas.md) (Vue Flow), [ADR 0010](../../docs/adr/0010-komponententests-mit-happy-dom.md) (Logik außerhalb der Komponente), [ADR 0011](../../docs/adr/0011-rueckfragen-in-der-oberflaeche-statt-als-systemmeldung.md) (Rückfragen in der Oberfläche), [ADR 0012](../../docs/adr/0012-eigener-fensterrahmen-mit-titlebaroverlay.md) (Fensterrahmen), [ADR 0026](../../docs/adr/0026-ein-terminal-modell.md) (ein Terminal-Modell).

Rezepte: [Ansicht im Hauptbereich](../../docs/howto/ansicht-im-hauptbereich.md), [Dialog](../../docs/howto/dialog.md), [Feld am Ticket](../../docs/howto/feld-am-ticket.md), [Gespeicherte Einstellung](../../docs/howto/gespeicherte-einstellung.md), [Menübefehl mit Kürzel](../../docs/howto/menuebefehl-mit-kuerzel.md), [Kürzel in der Übersicht](../../docs/howto/kuerzel-in-der-uebersicht.md), [Clickdummy](../../docs/howto/clickdummy.md), [Live-Prüfung](../../docs/howto/live-pruefung.md).

## Wie man hier eine Verbesserungs-Session startet

Zuerst die Karte lesen, vor allem „Regeln und Leitplanken“ und „Schulden und Reibung“, dazu die [Ordnerregel der Oberfläche](../../docs/architecture.md#ordnerregel-der-oberfläche). Dann ein Ticket aus `issues/` ab `02` wählen; jedes ist für eine Session geschnitten. Es gelten `npm run check:fast` beim Arbeiten, vor der Prüfspalte `npm run check` und `npm run quality:change`; sichtbare Änderungen zusätzlich mit `npm run live` ansehen.
