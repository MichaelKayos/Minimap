---
title: "Kern, Ports und Adapter"
description: "Die Funktionen des Hauptprozesses mit ihren Ports und Adaptern: Dateien, Git, Board, Explorer, Einrichtung, Studio-Browser; Ergebnisse statt Ausnahmen."
epic: "software-design"
---

# Kern, Ports und Adapter

Teil des Epics „Software Design“. Der Baustein ist das, was der Hauptprozess fachlich tut, und die Nähte zur Außenwelt: Die Funktionen (Ordner unter `src/main/`) lesen, schreiben, beobachten und starten nur über Ports; Adapter setzen die Ports mit Node, Electron, Git, chokidar, ripgrep und den Anbietern um. Fehler gehen als Ergebnis mit geschlossenem Grund hinaus, nicht als Ausnahme.

## Umfang

- `src/main/ports/`: alle Ports (Schnittstellen, nur Typen).
- `src/main/adapters/`: alle Adapter, ein Ordner je Bibliothek.
- Funktionen: `src/main/environment/`, `src/main/explorer/`, `src/main/git/`, `src/main/workflow/`, `src/main/workflows/`, `src/main/settings/`, `src/main/setup/`, `src/main/rename/`, `src/main/browser/`, `src/main/system-monitor/`, `src/main/i18n/`.
- Das Muster „Ergebnisse statt Ausnahmen“ im Hauptprozess (`Refused<R>`, `{ ok, failure }`, Sperrliste der alten Formen).

## Abgrenzung zu den Nachbarn

- **Prozesse und Zusammenbau** (`prozesse-und-zusammenbau`): `compose`, `host-parts` und die Wahl der echten Adapter gehören dorthin; hier steht, was ein Port verspricht und wie der Adapter es hält.
- **Vertrag und IPC** (`vertrag-und-ipc`): Routen unter `src/main/ipc/routes/` reichen nur weiter; die Fachlogik dahinter ist hier.
- **Agenten-Anbindung** (`agenten-anbindung`): Sessions, Terminals, Anbieter, Autopilot, Inbox und Studio-MCP. Ihre Ports und Adapter (`pty`, `claude-*`, `codex`, `gemini-provider`, `node-pty`, `quota`, `sqlite`) liegen physisch hier; was sie fachlich tun, steht dort. Diese Karte nennt sie nur in der Übersicht.
- **Geteilte Domänenlogik** (`geteilte-domaene`): Die Entscheidungen (`src/shared/workflow`, `src/shared/git`, `src/shared/setup` …) sind dort; hier nur, wer sie im Hauptprozess aufruft.
- **Daten und Persistenz** (`daten-und-persistenz`): Formate, Speicherorte und Migrationen; hier der Datei-Port und seine Schreibregeln als Naht.
- **Testarchitektur** (`testarchitektur`): Lint-Regeln, fallow-Zonen und Fakes als Werkzeug; hier nur, welche Regel diesen Baustein betrifft.

## Karte und Grundlagen

- Karte: [specs/karte.md](specs/karte.md)
- [docs/architecture.md](../../docs/architecture.md), Abschnitte „Schichten und Ordner“, „Was wohin gehört“, „Richtung → Werkzeug“, „Fehler und Ergebnisse“
- ADRs: [0015](../../docs/adr/0015-hauptprozess-als-duenne-schicht.md) (dünner Hauptprozess, Ports), [0016](../../docs/adr/0016-git-nur-fuer-worktrees.md), [0017](../../docs/adr/0017-git-status-in-der-statusleiste.md), [0021 Textsuche](../../docs/adr/0021-textsuche-mit-ripgrep.md), [0021 Git-Aktionen](../../docs/adr/0021-git-aktionen-in-workflows.md), [0022 Git-Leiste](../../docs/adr/0022-git-leiste-liest-und-schreibt.md), [0023 bestätigter Commit](../../docs/adr/0023-bestaetigter-commit.md), [0023 Worktree-Diff](../../docs/adr/0023-worktree-diff-zum-pruefen.md), [0024 Git-Voraussetzung](../../docs/adr/0024-git-voraussetzung.md), [0020 Studio](../../docs/adr/0020-design-studio-zeigt-seiten-in-einer-webcontentsview-mit-cdp.md), [0018 HTML-Vorschau](../../docs/adr/0018-html-vorschau-fuehrt-skripte-im-abgeschotteten-rahmen-aus.md)
- Rezepte: [Port mit Adapter](../../docs/howto/port-mit-adapter.md), [Neues beobachtetes Ding](../../docs/howto/beobachtetes-ding.md), [Gespeicherte Einstellung](../../docs/howto/gespeicherte-einstellung.md), [Feld am Ticket](../../docs/howto/feld-am-ticket.md), [Anfrage oder Ereignis](../../docs/howto/anfrage-oder-ereignis.md)

## Wie man hier eine Verbesserungs-Session startet

Lies die Karte, besonders „Regeln und Leitplanken“ und „Schulden und Reibung“, und wähle ein Ticket unter `issues/` (02 und folgende sind nach Nutzen geordnet). PR #49 ist gemergt (`94b02eb4a`); was er hier geändert hat, steht in der Karte unter „Was PR #49 gebracht hat“, laufende Arbeit unter „Laufende Änderungen“. Es gelten `npm run check:fast` während der Arbeit, vor der Prüfspalte `npm run check` und `npm run quality:change`; die Grenzen prüfen fallow (`.fallowrc.jsonc`, `.fallowrc.main.jsonc`) und ESLint mit der Ratsche in `eslint-suppressions.json`.

## Integration von App, Kern und Erweiterungen

[Gemeinsamer Implementierungsplan und Reihenfolge](../architecture/specs/plugin-app-core.md) · [Architekturreview](../architecture/research/plugin-app-core/README.md)

- [10 · Git hinter einem öffentlichen Port verdrahten](issues/10-git-verdrahtung.md)
