# 05: Tabelle der Bereiche in der Ordnerregel vervollständigen

**What to build:** Die Tabelle der Bereiche in `docs/architecture.md` nennt jeden Bereichsordner, den es unter `src/renderer/src/` gibt, mit einem Satz, wofür er gebaut ist.

**Type:** task

**Status:** needs-triage

## Befund

- `docs/architecture.md:70-88`: Die Tabelle nennt `canvas`, `explorer`, `search`, `preview`, `sessions`, `terminal`, `workflow`, `studio`, `autopilot`, `setup`, `start`, `settings`, `extensions`, `git-bar`, `system-monitor` und `frame`. Es fehlen `agent-inbox` (`src/renderer/src/agent-inbox/`, 13 Module, 73 Einträge unter `components/agent-inbox/`), `browser` (`src/renderer/src/browser/`, 5 Module, 15 Komponenten) und `workflows` (`src/renderer/src/workflows/`, 10 Module, Komponenten in 7 Unterordnern).
- Die Ordnerregel sagt, eine Datei finde ihren Ordner über die Tabelle (Frage 2). Für diese drei Bereiche gibt es keine Antwort; wer dort etwas anlegt, muss raten.
- Der Eintrag `studio` (`docs/architecture.md:80`) nennt Prototypen und Rückmeldungen, nicht aber Interviews, Personas und Recherche, die unter `components/studio/` liegen.
- PR #49 (gemergt in `94b02eb4a`) hat die Zeile `extensions` ergänzt (`:85`) und `src/renderer/src/plugins/` in die Ordnertabelle aufgenommen (`:46`). Neu ohne Zeile ist `components/worktrees/` (vier Komponenten, ohne Ordner reiner Module); wohin es gehört, entscheidet Ticket 08.

## Abnahmekriterien

- [ ] Jeder Ordner reiner Module unter `src/renderer/src/` (außer `app`, `stores`, `composables`, `components`, `assets`, `styles`, `errors`, `menus`, `util`) hat eine Zeile in der Tabelle.
  - Prüfung: standard · Liste der Ordner gegen die Zeilen der Tabelle abgeglichen · manual
- [ ] Die Zeile `studio` beschreibt alles, was heute unter `components/studio/` und `studio/` liegt.
  - Prüfung: standard · Inhalt des Ordners gegen den Text abgeglichen · manual
- [ ] Ein frischer Agent ohne Vorwissen ordnet fünf Dateien aus den drei neuen Bereichen nur mit dem Abschnitt „Ordnerregel der Oberfläche“ richtig ein.
  - Prüfung: review · fünf von fünf richtig · manual

## Comments

- 2026-12-18: PR #49 ist gemergt (94b02eb4a), Ticket kann beginnen. Die Zeile `extensions` gibt es schon; es fehlen weiter `agent-inbox`, `browser` und `workflows`.
