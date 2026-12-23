# 18: Ansicht: Zeile und Auswahl einer Datei melden

**What to build:** Das Fenster meldet für `ViewSubject` einer geöffneten Datei Zeile und Auswahl (`stores/page-context.ts`), sodass `view_show` sie nennt; abgespalten aus Ticket 05 (Kriterium 5), damit PR #280 in die Prüfung gehen kann.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Die Oberfläche meldet typisierte Angaben für `ViewSubject` (Datei mit Zeile und Auswahl, Session mit Kennung und Status als Wort, Board mit Feature und Ticket, Raster mit Zahl je Status), nicht nur die Art der Seite.
  - Prüfung: review · Text der Ansicht nennt die Angaben · studio

## Comments

- 2026-12-22 (Aufteilung, Orchestrator): Abgespalten aus [05](05-ansicht-im-hauptprozess.md), Kriterium 5. Stand dort: Schema (`src/shared/agent-api/view.ts`) und `viewText` kennen Zeile und Auswahl einer Datei; Session, Board und Raster melden ihre Angaben schon. Für eine Datei meldete die Oberfläche zuerst nur `{ kind: 'file', entry }` (`file()` in `src/renderer/src/stores/page-context.ts`).
- 2026-12-22 (Aufteilung, Orchestrator): Laut Kommentar „Umsetzung, Writer“ in Ticket 05 vom 2026-12-21 ist das Melden von Zeile und Auswahl schon gebaut (`stores/file-cursor.ts`, `withCursor` in `preview/file-cursor.ts`, `FilePreviewCode.vue`, `MarkdownEditor.vue`, `use-document-selection.ts`; Tests `file-cursor.node.test.ts`, `page-context.test.ts`, `FilePreviewCode.test.ts`, `SelectionActions.test.ts`; Journey `ansicht-an-einen-fremden-agenten-geben` liest README.md Zeile 1–3 in `view_show`, lokal grün). Es fehlt die Abnahme: CI-Lauf auf dem Commit, Beleg je Angabe (Datei, Session, Board, Raster) und die Prüfung im Studio (Text der Ansicht nennt die Angaben). Von Hand: eine Datei mit Auswahl öffnen und `view_show` lesen.
- 2026-12-22 (Prüfung, Orchestrator): Erfüllt: Das Kriterium ist im Ursprungsticket abgehakt, CI grün auf c25b1897c (https://github.com/MichaelKayos/Minimap/actions/runs/51082065132). Zum Schließen durch den Nutzer.
