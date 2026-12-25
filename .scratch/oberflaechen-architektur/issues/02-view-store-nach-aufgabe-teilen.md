---
stage: verify
---

# 02: `stores/view.ts` nach Aufgabe teilen

**What to build:** Der Store `view` gibt heute 72 Mitglieder zurück; er wird nach Aufgabe in mehrere Stores geteilt (etwa Ansicht und Navigation, Felder und Teiler, Datei öffnen und Sprünge), ohne dass sich Verhalten ändert.

**Type:** task

**Status:** needs-triage

## Befund

- `src/renderer/src/stores/view.ts:490`: Das `return` nennt 72 Mitglieder: Ansicht und Navigation (`view`, `navigate`, `switchWorkspace`, `onNavigated`, `park`, `unpark`), Felder und Teiler (`activate`, `activateNeighbour`, `moveDivider`, `takeShares`, `balancePanes`, `toggleMaximized`, `splitPane`, `hover`, `previewEdge`), Abfragen (`paneOfSession`, `paneOfFile`, `contentOf`, `sessionsInPanes`), Dateien und Sprünge (`showFile`, `showFileBeside`, `showFileAt`, `queueJump`, `jumpOf`, `takeJump`).
- 83 Dateien unter `src/renderer/src/` und 124 Testdateien importieren `stores/view`. Jede Änderung am Rahmen berührt dieselbe Datei.
- Die Datei hat etwa 383 Codezeilen; die Grenze von ESLint ist 400 (`eslint.config.js:688`). Der nächste Schritt passt kaum noch hinein.
- Den Reducer (`frame/main-view.ts`) und die Übergänge (`frame/view-transitions.ts:79`) gibt es schon als reine Module; offen ist der Schnitt des Stores. Vorbild für den Schnitt ist oberflaechen-architektur/11 (acht Stores aus einem, Entwurf vor dem Bauen); dessen offenes Kriterium „keine Store-Datei über 500 Zeilen“ hängt auch an dieser Datei.

## Abnahmekriterien

- [x] Der Schnitt steht vor dem Bauen als Kommentar im Ticket: Stores, Mitglieder je Store, wer wen kennt, ohne Kreis.
  - Prüfung: standard · Schnitt nennt jedes der 72 Mitglieder genau einmal · manual
  - Beleg: manuell · Schnitt unter Comments; er nennt die 94 Mitglieder von heute statt der 72 aus dem Ticket · 2ab513aa3
- [x] Kein Store aus dem Schnitt gibt mehr als etwa 30 Mitglieder zurück, keine Datei liegt über 300 Codezeilen.
  - Prüfung: standard · Zählung der Mitglieder und Codezeilen je neuer Datei im Kommentar · manual
  - Beleg: befehl · Zählung unter Comments: höchstens 29 Mitglieder, höchstens 187 Codezeilen · 2ab513aa3
- [x] Verhalten unverändert: Tests ändern sich nur in Importen und im Store, an dem ein Mitglied hängt.
  - Prüfung: standard · Diff der Tests zeigt nur Importe und Store-Namen · manual
  - Beleg: test · Erwartungen gleich bis auf den Store; Abweichungen unter Comments; CI-Lauf 51629476979 („CI grün“) · 2ab513aa3
- [x] `npm run check` und der E2E-Kern sind grün; `npm run quality:change` meldet nichts Neues.
  - Prüfung: standard · Ergebnis der Läufe im Kommentar · manual
  - Beleg: befehl · statt `npm run check` lokal die CI: CI-Lauf 51629476979 („CI grün“), ganze Linux-E2E-Suite; `npm run quality:change` vor den letzten Merges ohne neuen sicheren Befund · 2ab513aa3
- [x] `docs/architecture.md` (Abschnitt „Was der Hauptbereich zeigt“) und das Rezept `docs/howto/ansicht-im-hauptbereich.md` nennen die neuen Stores.
  - Prüfung: standard · Text gegen die neuen Dateien abgeglichen · manual
  - Beleg: manuell · Abschnitt und Rezept mit den neuen Stores abgeglichen · 2ab513aa3

## Comments

- 2026-12-24, nachgeprüft auf `abbbc1c12` und auf `ready-for-agent` gesetzt (Luis: nachprüfen und freigeben). `stores/view.ts` hat 565 Zeilen und gibt rund 74 Mitglieder zurück (grob gezählt; im Befund 72). 108 Dateien unter `src/renderer/src/` importieren den Store (im Befund 83). Seit #277 liegen Tabs und Verlauf schon in `stores/view-tabs.ts` und `stores/view-history.ts`; der Schnitt zählt sie mit. Die Zeilennummern im Befund sind veraltet, der Befund selbst gilt. Blockiert oberflaechen-architektur/25.
- 2026-12-24, für den Autopilot nachgeführt: Prüfweg nach `AGENTS.md` (schnelle Schleife lokal, CI am Pull Request); der Schnitt entsteht vorher in Ticket 76, das der Nutzer liest und schließt.
- 2026-12-24: Schnitt vor dem Bauen. Der Store hat inzwischen 94 Mitglieder (565 Zeilen, mit `view-tabs.ts`), nicht 72. Vier Stores nach Aufgabe, jedes Mitglied genau einmal:
  - **`view`** (`stores/view.ts`, 27): was der Hauptbereich zeigt, und `navigate` als einziger Weg, es zu ändern. `view`, `navigate`, `navigatePluginPage`, `switchWorkspace`, `onNavigated`, `restorations`, `paneMoves`, `offerRemembered`, `layout`, `arrangement`, `panes`, `activePane`, `active`, `isSplit`, `activeTerminal`, `activeReading`, `activeFile`, `terminalIds`, `newSessionShown`, `page`, `worktree`, `overviewWorktree`, `workflowView`, `epic`, `contentOf`, `shownPaneOfTerminal`, `hasKeys`.
  - **`viewTabs`** (`stores/view-tabs.ts`, 29): die Tabs und wo ein Inhalt sein Zuhause hat. `tabs`, `frontTab`, `retainedTab`, `arrangementTab`, `tabOfWorkspace`, `linkTab`, `closeOtherTabs`, `newWorkspaceTab`, `openWorkspaceTab`, `mountedTabs`, `tabPanes`, `homeOf`, `inFront`, `paneOfSession`, `paneOfFile`, `paneOfTerminal`, `sessionsInPanes`, `filesInPanes`, `tabList`, `refreshHidden`, `openInNewTab`, `keepTab`, `moveTab`, `canMoveToTab`, `moveTargets`, `moveToTab`, `showTab`, `closeTab`, `showWorkspace`.
  - **`viewPanes`** (`stores/view-panes.ts`, 27): Felder, Teiler, Sperren und Vergrößern. `arrangementPanes`, `retainedPanes`, `isPaneLocked`, `setPaneLocked`, `sessionsInArrangement`, `canClosePane`, `activate`, `activateNeighbour`, `splitAt`, `previewEdge`, `splitPane`, `fillPane`, `closeDeletedFiles`, `keepMissing`, `retainWorkspaceSlots`, `side`, `measured`, `hovering`, `hover`, `maximized`, `toggleMaximized`, `restore`, `dividerMoving`, `setDividerMoving`, `balancePanes`, `moveDivider`, `takeShares`.
  - **`viewOpen`** (`stores/view-open.ts`, 11): Inhalte und Dateien öffnen, mit Sprung zur Zeile. `open`, `showAlone`, `showOverlay`, `closeOverlay`, `showFile`, `showFileFromTerminal`, `showFileBeside`, `showFileAt`, `queueJump`, `jumpOf`, `takeJump`.

  Wer wen kennt, ohne Kreis: `viewOpen` → `viewPanes` → `viewTabs` → `view` → `viewFrame`; jeder Store darf auch die weiter unten nutzen. `viewFrame` (`stores/view-frame.ts`) hält den gemeinsamen Stand (Tabs, vergrößertes Feld, Zähler der Felder) und die eine Stelle, die ihn setzt. Er ist kein Store der Oberfläche: ESLint erlaubt den Import nur den vier Stores, damit weiter allein `navigate` und die Wege darüber die Ansicht ändern.
- 2026-12-24: gebaut wie im Schnitt. Mitglieder und Codezeilen (ohne Leer- und Kommentarzeilen): `view` 27 / 92, `view-tabs` 29 / 117, `view-panes` 27 / 187, `view-open` 11 / 70; der interne Stand `view-frame` 70 Zeilen. Die Regel, dass nur die vier Stores `viewFrame` importieren, prüft `tests/lint/stand-des-hauptbereichs.test.ts`.
  - **Abweichungen von „nur Importe und Store-Namen“ in den Tests:** `new-session.test.ts` und `workspace-library.test.ts` lagen mit den neuen Importen über 450 Zeilen; je ein `describe` steht jetzt unverändert in `new-session.beside.test.ts` und `workspace-library.presets.test.ts`. Ungenutzte Variablen und einmal benutzte Stores sind weggefallen.
  - **Mit umgezogen:** `NewSessionState` und `startInput` stehen in `src/renderer/src/sessions/new-session-state.ts`, sonst hätten `terminals.ts` und `new-session.ts` 404 Zeilen (Grenze 400).
  - „Zuletzt verwendet“ (`use-recent-opens.ts`) hört auf Aktionsnamen eines Stores und hört jetzt auf `viewOpen`.
- 2026-12-24: In die Prüfspalte. Stand 2ab513aa3, CI-Lauf https://github.com/MichaelKayos/Minimap/actions/runs/51629476979 grün; auch die Plattform-Tests unter macOS und Windows. Auf Wunsch des Nutzers über die CI geprüft: `check:push` und die E2E liefen lokal nicht.
  - Lokal rissen `plugin-area.test.ts` und `plugin-page-aside.test.ts` unter Last die Grenze von 10 s, `plugin-area` auch vor dem Umbau; in der CI grün.
  - Von Hand noch nicht geprüft: Tabs verschieben, Feld teilen und vergrößern, Sprung zur Zeile, Workspace wechseln.
