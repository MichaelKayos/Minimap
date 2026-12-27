---
stage: verify
---

# 65: Einzeilige Kopfzeilen, Angaben der Session in der Fußzeile

**What to build:** Die Kopfzeilen aller Felder werden einzeilig. Bei einer Session stehen Titel, Status als Wort und Knöpfe oben; ihre Angaben (Anbieter, Worktree, Model, Herkunft, Subagents, Ticket) stehen in einer neuen Fußzeile unter dem Terminal, aufgebaut wie die Statuszeile von Claude Code. Die gespiegelten Zahlen folgen in [66](66-fusszeile-gespiegelte-zahlen.md). Spezifikation: [specs/fusszeile.md](../specs/fusszeile.md).

**Type:** feature

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Die Kopfzeile einer Session ist eine Zeile: Zeichen, Titel, Status als Wort mit Punkt, rechts die Knöpfe wie bisher. Unter 330 px stehen Raster-Popup und Vergrößern nur im ⋯-Menü.
- [x] Die Kopfzeilen der übrigen Felder (Shell, Git-Diff, entfernte Branches, Worktree-Diff, leeres Feld, native Session) sind ebenfalls einzeilig, gleich hoch wie die einer Session.
- [x] Unter dem Terminal einer Session steht die Fußzeile in Mono mit `│` als Trenner: Anbieter, Worktree mit Zustand, Model, Herkunft, Subagents (Tooltip mit Namen), verknüpftes Ticket. Fehlt eine Angabe, fehlt sie ganz, ohne „–“.
- [x] Die Fußzeile steht vom ersten Bild an da, auch während die Session startet: Das Terminal ändert seine Größe nicht, wenn Angaben dazukommen.
- [x] Die Vorschau einer Session-Kachel rechnet mit Kopf- und Fußzeile, die einer Shell-Kachel nur mit der Kopfzeile; Vorschau und Feld zeigen gleich viele Zeilen und Spalten.
- [x] Die Leseansicht hat dieselbe Fußzeile, ohne Subagents (die stehen dort in eigener Zeile).
- [x] In schmalen Feldern fallen Angaben in fester Reihenfolge weg; Status als Wort, Zustand des Worktrees und Ticket bleiben.
- [x] Minimap ändert weder die Statuszeile noch die Konfiguration von Claude Code.

## Comments

- 2026-12-18: Clickdummy unter [prototype/fusszeile/](../prototype/fusszeile/README.md), `npm run clickdummy -- sessions/fusszeile`.
- 2026-12-18: Runde 2: zwei Zeilen als Vorgabe, je Feld gemerkt; Aufwand und Board in die Titelzeile des Fensters; Limits nach Recherche in kosten/11 (Entscheidungen 7–9 der Spezifikation).
- 2026-12-18: Geteilt: 65 baut einzeilige Kopfzeilen und die erste Zeile der Fußzeile (was Minimap weiß); gespiegelte Zahlen, Einklappen und Aufwand/Board in der Titelzeile gehen nach 66. Die Herkunft bleibt in der Fußzeile (im Clickdummy fehlte sie, entschieden war das nicht). Alle Kopfzeilen einzeilig: Entscheidung 10.
- 2026-12-18: Gebaut auf `minimap/session-40c7`, Draft-PR #120. CI grün auf `450cd0b1f` (Lauf 50394794218; der erste Versuch scheiterte an einem Ladefehler des Fensters in `09-agenten-koordinieren/sessionen-befragen`, ohne Bezug zur Änderung, im Neulauf grün). Lokal: `quality:change` ohne neue Befunde; E2E `--files=02,03,06,raster` und `--files=08` grün; `check:fast` grün bis auf Zeitüberschreitungen unter Last, die auch vor der Änderung scheitern, und `extension-trust` (EPERM auf symlink unter Windows). Im Browser-Build (`dev:web`) gesehen: Kopfzeile 40 px, Fußzeile 28 px, Statuswort bleibt bis 240 px ganz, das Ticket bleibt.
  - Abweichungen: Die Kopfzeile der Vorschau (Datei, Ticket-Kopie) hat eine Mindesthöhe statt fester Höhe; die Markdown-Leiste bricht unter 740 px wie bisher um (`markdown-toolbar.web.mjs`). „Übernehmen“ in der Leseansicht fällt unter 520 px weg, das Übergabe-Feld darunter bietet dasselbe. Der Anbieter steht als Zeichen („C“) mit Namen im Tooltip, wie im Clickdummy. Die native Session zeigt jetzt „·“ vor dem Anbieter.
  - Von Hand zu prüfen: echte App mit laufender Session (`npm run live`), Shell- und Git-Felder schmal, Vorschau-Leiste unter 390 px.
