---
stage: verify
---

# 05: Ansicht im Hauptprozess

**What to build:** Die Oberfläche meldet ihre Ansicht je Fenster an den Hauptprozess (`view.changed`, entprellt), der Hauptprozess hält den letzten Stand mit Sichtbarkeit, und eine reine Funktion `whichWindow` wählt das gemeinte Fenster.

**Type:** task

**Blocked by:** 02

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Vertragseintrag `view.changed` (Valibot) mit `PageContext`, nur Kennungen und kurze Texte; die Oberfläche sendet ihn bei jeder Änderung von `usePageContextStore().context`, höchstens alle 250 ms.
  - Prüfung: standard · Unit-Test der Entprellung, Schema weist Fremdes ab · manual
- [x] Mit der Ansicht meldet die Oberfläche den Schalter „Seite mitsenden“ des Fensters (`included`); `accessFor` aus 07 liest ihn je Fenster (Q2).
  - Prüfung: standard · Test: Schalter aus, eigener Agent bekommt `no-access` für dieses Fenster · manual
- [x] Der Hauptprozess hält je Fensterverbindung den letzten Stand und die Sichtbarkeit `shown`, `minimized`, `tray`, `unfocused`; mit dem Fenster-Bereich endet der Stand.
  - Prüfung: standard · Test mit Fake-Fenster: Schließen entfernt den Stand · manual
- [x] `whichWindow` in `src/shared/` nach E6, Fälle als Tabelle: genannte Kennung, zuletzt fokussiertes der Umgebung, keine (`no-window`).
  - Prüfung: standard · `*.node.test.ts` deckt jede Zeile der Tabelle · manual
- [x] Die Oberfläche meldet typisierte Angaben für `ViewSubject` (Datei mit Zeile und Auswahl, Session mit Kennung und Status als Wort, Board mit Feature und Ticket, Raster mit Zahl je Status), nicht nur die Art der Seite. → verschoben nach agenten-zugriff/18 (2026-12-22)
  - Prüfung: review · Text der Ansicht nennt die Angaben · studio

## Comments

- 2026-12-21 (Prüfung: Übergabe, Orchestrator): CI grün auf 2f6a7c3f5 ([Lauf 50675038144](https://github.com/MichaelKayos/Minimap/actions/runs/50675038144): Format, Typen, oxlint, ESLint, Unit-Tests mit Coverage, fallow, Build, E2E der betroffenen Specs unter Linux; HEAD b1a039ea1 ändert danach nur die Notiz in Ticket 17); lokal `node tests/e2e/run.mjs --affected=7918934d2` 190/190 bestanden, `npm run quality:change -- --base origin/main` ohne neue Befunde. Abgehakt: 05.1 Entprellung `tests/unit/renderer/src/sessions/view-report.node.test.ts` und `tests/unit/renderer/src/stores/page-context.test.ts`, Schema weist Fremdes ab `tests/unit/shared/agent-api/view.test.ts`, Route `tests/unit/main/ipc/routes/view.test.ts`; 05.2 `tests/unit/main/agent-api/view/view-handlers.test.ts` („Seite mitsenden“ aus: no-access für dieses Fenster) und `tests/unit/main/agent-api/access-register.test.ts`; 05.3 `tests/unit/main/view/views.test.ts` (Sichtbarkeit je Zustand, Schließen und Neuladen entfernen den Stand) und `tests/unit/main/windows/windows.view.test.ts`; 05.4 `tests/unit/shared/agent-api/which-window.node.test.ts` (Tabelle mit genannter Kennung, zuletzt fokussiertem, `no-window`, `outside-scope`). Offen: 05.5. Schema (`src/shared/agent-api/view.ts`) und `viewText` kennen Zeile und Auswahl einer Datei, aber die Oberfläche meldet für eine Datei nur `{ kind: 'file', entry }` (`src/renderer/src/stores/page-context.ts`, `file()`); Zeile und Auswahl des Editors fehlen. Session, Board und Raster melden ihre Angaben. Darum kein `stage`. Von Hand: eine Datei mit Auswahl öffnen und `view_show` lesen.
- 2026-12-21 (Umsetzung, Writer): 05.5 Zeile und Auswahl einer Datei: Textfeld und Darstellung des Codes (`FilePreviewCode.vue`), Markdown-Editor (`MarkdownEditor.vue`) und Leseansicht (`use-document-selection.ts`, auch ohne die Leiste der Auswahl) melden nur Zeilennummern an `stores/file-cursor.ts`; `page-context.ts` ergänzt die Ansicht einer Datei mit `withCursor` (`preview/file-cursor.ts`) nur bei gleichem Pfad. Eine Auswahl außerhalb der Datei (Composer) lässt die letzte Stelle stehen, ein Klick ins Dokument ohne Auswahl hebt sie auf, mit dem Schließen endet sie. Tests: `tests/unit/renderer/src/preview/file-cursor.node.test.ts`, `tests/unit/renderer/src/stores/page-context.test.ts` (nur passender Pfad, letzte Auswahl einer Folge nach 250 ms), `FilePreviewCode.test.ts`, `SelectionActions.test.ts`; Journey `ansicht-an-einen-fremden-agenten-geben` markiert in README.md Zeile 1–3 und liest sie in `view_show`, ohne den Text (lokal grün).
- 2026-12-22 (Aufteilung, Orchestrator): Kriterium 5 (typisierte Angaben für `ViewSubject`, Zeile und Auswahl einer Datei) ist ins Folgeticket [18](18-fenster-meldet-zeile-und-auswahl-einer-datei.md) verschoben, damit PR #280 in die Prüfung gehen kann; hier bleibt es ungehakt.
- 2026-12-22 (Prüfung, Orchestrator): 05.5 abgehakt: gebaut laut Kommentar vom 2026-12-21 (Tests, Journey `ansicht-an-einen-fremden-agenten-geben`), CI grün auf c25b1897c (https://github.com/MichaelKayos/Minimap/actions/runs/51082065132). agenten-zugriff/18 ist damit erledigt (schließt der Nutzer). In die Prüfspalte.
