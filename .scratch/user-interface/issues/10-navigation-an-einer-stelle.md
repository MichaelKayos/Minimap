---
stage: verify
---
# 10: Navigation an einer Stelle; Ansichten aus einem Register

**Früher:** `technik/178`

**What to build:** Navigation an einer Stelle; Ansichten aus einem Register.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 4.3, Größe L, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 3.3; Review 6, 8.2. **Was:** `navigate(event)` in `stores/view.ts`: erst die Wächter (ungespeicherte Änderungen), dann der Reducer, dann Eintritt und Austritt je Art. Ein Register `Art → { Komponente (nachgeladen), Titel, Symbol, resolves }`; `EnvironmentView.vue` rendert aus `view.kind`. Die vier Watcher mit `flush: 'sync'` (heute 5), das `setTimeout(0)` im Verlauf und das Abfolgen von Aufrufen beim Wiederherstellen entfallen. Dateinavigation (`showFile`, `showFileBeside`, `closeDeletedFiles`, `closeHalf`) verlässt den Store der Terminals. In `docs/architecture.md`: was zum Verlauf gehört (dauerhaft) und was nicht (Scrollen, Schreibmarke, Teiler).

## Abnahmekriterien

- [x] Kein Aufrufer ändert die Ansicht an `navigate` vorbei (Lint oder Suche); jeder Weg läuft durch die Wächter (Test je Wächter).
- [x] Eine neue Ansicht braucht drei bis fünf Dateien (im Rezept nachgezählt).
- [x] Die Tests des Verlaufs laufen ohne echte Zeitgeber.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 4. Zahlen auf `1d08ee9e` (nach dem Merge der Felder) nachgezählt, siehe Spalte „Nach Welle 3“ der Messlatte.
- 2026-12-10, Prüfung vor der Umsetzung (Stand `3a9044b1`, nach den Feldern app-rahmen/36 bis 48 und terminal/35). **Angehalten, nichts am Code geändert:** Die Felder ändern den Sinn von Kriterium 1 und 2 und den Satz „`EnvironmentView.vue` rendert aus `view.kind`“; siehe „Zu entscheiden“.

  **Schon erledigt**
  - Reducer: `next(view, event, id)` in `src/renderer/src/frame/main-view.ts` (20 Ereignisse, auch Felder: `split`, `move`, `close`, `follow`, `arrange` …); `dispatch` in `src/renderer/src/stores/view.ts` ist der eine Weg in den Reducer, daneben `set` (Zurück/Vor), `park` und `changeLayout` (Teiler) im selben Store.
  - Wächter als eigener Store: `src/renderer/src/stores/leave-guards.ts` (Canvas über `registerLeaveGuard`, Dateien über `editing.confirmLeave`; `leaving`, `guarded`, `confirm`), je Feld an der `PaneId`.
  - Seit terminal/35 und app-rahmen/43 verlässt fast kein Weg mehr ein Feld: Öffnen legt ein neues Feld an statt zu ersetzen, „Zurück zum Raster“ behält die Anordnung (`park`) und fragt bewusst nichts. Gefragt wird heute nur an zwei Stellen: ✕ eines Feldes (`terminals.closePane`: `guarded` und `leaving`) und Zurück/Vor (`use-view-history.ts`: `guards.confirm(leavingPanes(…))`).
  - `closeHalf` gibt es nicht mehr (jetzt `closePane`).

  **Fehlt**
  - `navigate(event)` mit Wächtern davor: Die Wächter ruft heute der Aufrufer, nicht der Store. 35 Aufrufe ändern die Ansicht über `dispatch`/`set`/`park`/`unpark`/`open`, in 7 Dateien (`stores/terminals.ts` 18, `stores/workflow.ts` 6, `stores/new-session.ts` 4, `components/frame/EnvironmentView.vue` 4, `stores/drag.ts`, `components/frame/PaneMenu.vue`, `composables/use-view-history.ts` je 1).
  - Eintritt und Austritt je Art: heute verstreut. `forgetLeft` nach `dispatch` von Hand in `showInActive`, `showBeside`, `replaceIn`, `closePaneNow`, `releaseLeft` (`stores/terminals.ts`); dazu Watcher mit `flush: 'sync'`: **5** (Ticket: 5, Plan: 4), davon 4 Navigation (`stores/terminals.ts:239` `terminalIds` → `add`; `stores/workflow.ts:410` Epic → Suche leeren, `:753` Board-Feature → `selectFeature`, `:760` Ansicht → `leaveBoard`) und 1 Oberfläche (`components/frame/LayoutArea.vue:63`, Scrollstand beim Vergrößern; gehört nicht zur Navigation).
  - `setTimeout(0)` im Verlauf: `composables/use-view-history.ts:130` (Zwischenschritte wie erst Raster, dann Board). Der Test `tests/unit/renderer/src/components/frame/EnvironmentView.history.test.ts:57` wartet darum mit echtem `setTimeout(…, 5)` (Kriterium 3 offen).
  - Abfolge beim Wiederherstellen: `show` in `use-view-history.ts` ruft `terminals.back()`, `shown.set`, `terminals.releaseLeft` nacheinander.
  - Dateinavigation steht noch im Terminals-Store: `showFile`, `showFileBeside`, `showFileAt`, `closeDeletedFiles` (`stores/terminals.ts`).
  - Register `Art → { Komponente, Titel, Symbol, resolves }`: fehlt. `resolves` steht in `use-view-history.ts` und braucht die Stores von Board und Sessions.

  **Zahlen vorher** (eine neue Ansicht im Hauptbereich mit Verlauf, ohne Tests, nach dem Rezept `docs/howto/ansicht-im-hauptbereich.md`, nachgezählt am Vorbild Archiv): Pflicht 5 (`frame/view-history.ts`, `frame/main-view.ts`, `stores/view.ts`, Komponente, `EnvironmentView.vue` an vier Stellen), üblich 8 (mit Auslöser `OverviewTop.vue` und Texten de/en), 9 mit eigener Bedingung in `resolves` (`use-view-history.ts`). Ein neuer **Inhalt eines Feldes** (neben Session und Datei) braucht grob gezählt 9 bis 10: `frame/layout.ts`, `frame/main-view.ts`, `frame/layout-memory.ts`, `src/shared/contract/stored-layout.ts`, `components/frame/LayoutPane.vue`, `frame/pane-announcement.ts`, `use-view-history.ts`, Komponente, Texte de/en.

  **Zu entscheiden** (die Felder ändern den Sinn)
  1. Kriterium 1, „jeder Weg läuft durch die Wächter“: Vor den Feldern verließ jeder Wechsel die Ansicht; heute verlassen die meisten Wege kein Feld, und das Raster fragt absichtlich nicht. Vorschlag: `navigate` bestimmt die Felder, die gehen (Unterschied der Anordnung, gezeigt oder behalten, vorher/nachher, `leavingPanes`), und fragt nur, wenn darunter Ungespeichertes ist; Wege, die sich von selbst ergeben (gelöschte Datei, beendete Session, `/clear`, verschwundene Leseansicht), gehen ausdrücklich ohne Frage (`{ ask: false }` o. ä.). Ist diese Ausnahme mit dem Kriterium gemeint? Sonst fragt `closeDeletedFiles` nach dem Löschen ein zweites Mal (dateien/24).
  2. Register und „rendert aus `view.kind`“: Der Hauptbereich zeigt seit den Feldern Schichten zugleich (Raster immer, nur unsichtbar; `LayoutArea` auch hinter dem Raster, solange die Anordnung behalten ist; Board unter dem Vollbild über `via`). Aus `view.kind` rendern lassen sich nur die Seiten `archive`, `ended`, `features`/`board`. Außerdem darf keine Schicht außer `components/` eine Komponente importieren (fallow): Das Register zerfällt in einen reinen Teil (`frame/`, `resolves` mit den Daten als Parameter) und eine Tabelle der Komponenten in einer `.vue`. „Titel“ und „Symbol“ liest heute niemand; ohne Abnehmer wären sie Zeremonie. Vorschlag: Register nur für die Seiten, ohne Titel und Symbol.
  3. Kriterium 2, „eine neue Ansicht braucht drei bis fünf Dateien“: Ist eine Seite wie das Archiv gemeint (mit Register erreichbar: Typ in `view-history.ts` mit einem allgemeinen Ereignis `page`, Eintrag im Register, Komponente, dazu Auslöser und Texte = 3 bis 5) oder ein neuer Inhalt eines Feldes, die nach den Feldern wahrscheinlichere Erweiterung (heute 9 bis 10; 3 bis 5 bräuchte dort einen zweiten Umbau, der nicht im Plan steht)?
  4. Überschneidung mit 4.4 (oberflaechen-architektur/11): Drei der vier Watcher mit `flush: 'sync'` und `showFeatures`/`showBoard`/`close` liegen in `stores/workflow.ts`, genau im Teil „Navigation“, den 4.4 auslagert. Reihenfolge festlegen (4.4 zuerst, oder 4.3 setzt die Haken in die neue Datei). Mit 4.1 (app-rahmen/49): `goTo`, `backToGrid` und `showSessionList` in `EnvironmentView.vue`.
- 2026-12-10, entschieden (Koordinator, im Rahmen des Plans): (1) `navigate` bestimmt selbst, welche Felder gehen, und fragt nur bei Ungespeichertem; Wege, die von selbst geschehen (gelöschte Datei, beendete Session, `/clear`), laufen ausdrücklich ohne Frage durch `navigate` – Verhalten wie heute, keine zweite Frage nach dem Löschen (dateien/24). (2) Das Register gilt nur für die Seiten (Archiv, Beendet, Features/Board), ohne Titel und Symbol; reiner Teil unter `frame/`, die Tabelle der Komponenten in einer `.vue` unter `components/frame/`. (3) Kriterium 2 meint eine Seite wie das Archiv. Ein neuer Inhalt eines Feldes braucht einen eigenen Umbau und geht ins Interview nach Welle 5. (4) Reihenfolge: 4.3 setzt fort, wenn 4.4 (oberflaechen-architektur/11) und 4.1 (app-rahmen/49) zusammengeführt sind; die Watcher und `showFeatures`/`showBoard`/`close` liegen dann im Store, den 4.4 für die Navigation schneidet.
- 2026-12-10, umgesetzt nach den Entscheidungen oben (Stand nach dem Merge von `feature/fundament` mit 4.1, 4.2, 4.4, 4.6, 4.7, 4.8, 4.9). Nichts abgehakt, Spalte unverändert.

  **Änderung**
  - `navigate(schritte, { ask })` in `src/renderer/src/stores/view.ts`: erst der Reducer (`advance` in `src/renderer/src/frame/main-view.ts`; neu die Schritte `park`, `unpark`, `restore` und intern `reshape` für den Teiler), dann die Wächter (`hasUnsaved`/`confirm` in `stores/leave-guards.ts`), nur wenn ein Feld mit ungespeicherter Datei oder Canvas geht, dann ein Stand (`commit`), dann Eintritt und Austritt über `onNavigated`. Mehrere Schritte sind ein Wechsel. Wege von selbst (`ask: false`): gelöschte Datei, beendete Session, `/clear`, Leseansicht folgt ihrer Session, leeres Startfeld schließt.
  - `dispatch`, `set` und die Wächter-Hüllen `guarded`/`leaving` sind weg; `view` und `parked` gibt der Store nur zum Lesen heraus.
  - Eintritt und Austritt: Terminals (`stores/terminals.ts`: Terminal anlegen, Meldungen verwerfen, Fehler der neuen Session) und Board (`stores/workflow-navigation.ts`: Suche leeren, Feature wählen, aufräumen) hören über `onNavigated`; die vier Watcher mit `flush: 'sync'` der Navigation sind weg (übrig: `LayoutArea.vue`, Scrollstand beim Vergrößern, und `use-overlay.ts` aus app-rahmen/52, beide keine Navigation). Der Verlauf hält jeden Wechsel über `onNavigated` fest; `setTimeout(0)` und das Abfolgen beim Wiederherstellen (`terminals.back`, `releaseLeft`) sind weg.
  - Dateinavigation (`showFile`, `showFileBeside`, `showFileAt`, `closeDeletedFiles`, dazu `splitAt`) liegt im Store des Hauptbereichs statt im Terminals-Store.
  - Register der Seiten: `src/renderer/src/frame/pages.ts` (Seiten ohne Angaben, `resolves` für Features/Board) und `src/renderer/src/components/frame/MainPages.vue` (Tabelle der Komponenten, Fokus auf die Überschrift). Ereignis `list` heißt `page`. `EnvironmentView.vue` rendert die Seiten über `MainPages`; „Ticket aus dem Baum“, „Gehe zu → Features“, „Alle Sessions“ sind je ein Aufruf (`showPage` in `workflow-navigation.ts` parkt die Anordnung und zeigt das Board).
  - `useWorkflowStore` heißt `useWorkflowBoardStore`, ohne die sechs Durchreichungen; `EnvironmentView.vue` nutzt `useWorkflowNavigationStore` und `useWorkflowDialogsStore` direkt (zwei Stores mehr dort, betrifft 4.5).
  - Ohne Zeitgeber fiel ein Zufall weg: Das ✕ eines Feldes machte es per `pointerdown` erst aktiv, der Verlauf merkte sich das nur nicht, weil die Atempause beides zusammenzog. Jetzt macht ein ✕ (`data-closes-pane`) das Feld nicht aktiv (`LayoutPane.vue`, ✕ in `FilePreview.vue`, `SessionHeader.vue`, `EmptyPane.vue`); E2E 14 „Teilen, Öffnen und Schließen ergeben je einen Eintrag“ prüft das.
  - Doku: `docs/architecture.md` (Was der Hauptbereich zeigt; was zum Verlauf gehört und was nicht: Scrollen, Schreibmarke, Teiler, Vergrößern, behaltene Anordnung), Rezept `docs/howto/ansicht-im-hauptbereich.md`, `docs/howto/README.md`.

  **Zahlen** (eine neue Seite wie das Archiv, mit Verlauf, ohne Tests): vorher 5 Pflicht, 8 mit Auslöser und Texten, 9 mit Bedingung für Zurück und Vor; nachher 3 Pflicht (`frame/pages.ts`, `components/frame/MainPages.vue`, Komponente), 4 mit Auslöser, 6 mit Texten (de und en sind zwei Dateien); die Bedingung steht in `pages.ts` und kostet keine Datei. Mit „Gehe zu“ vorher 12 bis 15, nachher 7 bis 10. Watcher mit `flush: 'sync'` der Navigation: 4 → 0. `stores/terminals.ts` 756 → 686 Zeilen, `stores/view.ts` 360 → 428.

  **Stand der Kriterien**
  - Kriterium 1: Den Stand ändert nur `commit` in `stores/view.ts` (Suche: `view.value =` nur dort; `refreshParked`/`offerRemembered` ändern nur die behaltene Anordnung, keine Ansicht); außerhalb gibt es nur `navigate` und Bequemlichkeiten, die es rufen (`open`, `park`, `unpark`, `activate`, `showFile` …); `view`/`parked` sind `computed`, eine Zuweisung scheitert an der Typprüfung. Test je Wächter: `tests/unit/renderer/src/stores/view.navigate.test.ts` (Datei: „Abbrechen“ und „Verwerfen“; Canvas: „nein“, „ja“, ohne Ungeschriebenes; ohne Frage bei Wegen, die kein Feld schließen, beim Parken und mit `ask: false`). Erfüllt im Sinne der Entscheidung (1).
  - Kriterium 2: 3 Pflicht, 4 mit Auslöser, 6 mit Texten de/en (im Rezept nachgezählt). Drei bis fünf erfüllt ohne Texte; mit beiden Sprachdateien sind es 6. Entscheidung, ob die Texte zählen, offen.
  - Kriterium 3: `tests/unit/renderer/src/components/frame/EnvironmentView.history.test.ts` wartet nur noch auf Versprechen (`flushPromises`), kein `setTimeout`; ebenso `stores/view-history.test.ts`, `frame/view-history.test.ts`, `TitleBar.test.ts`. Erfüllt.

  **Geprüft**: `npm run typecheck`, `npx eslint src tests` (0 Befunde), Unit-Tests `node`, `dom`, `ssr` unter `tests/unit/renderer` (283 Dateien, 2952 Tests grün), Lint-Tests `richtungen`, `schichten-der-oberflaeche`, `komponenten-ohne-schreiben`, `feste-texte`, `aliase-der-tests`, `fenster-tasten`, `ergebnisformen`, `npm run build` und `npm run budget`, `npm run quality:change -- --base feature/fundament` (Exit 0; gemeldet, aber nicht blockierend: der Zuhörer in `workflow-navigation.ts` mit geschätztem CRAP 56, Abdeckung durch die Tests des Boards), E2E `14-datei-neben-vollbild` (41 grün) und `15-tastatur` (1 grün, 2 nur unter Windows) einzeln. **Nicht geprüft**: `npm run check` (Abdeckung gemessen), übrige Lint-Tests, übrige E2E.
- 2026-12-10, entschieden (Koordinator) zu Kriterium 2: Die zwei Sprachdateien zählen nicht mit; Texte braucht jede Oberfläche, sie sind keine Kosten der Navigation. Damit 3 Dateien, mit Auslöser 4: Kriterium 2 gilt als erfüllt.
- 2026-12-10, Ende Welle 4: `npm run check` grün (534 Testdateien, 6010 Tests), `test:e2e` grün, `quality:change` gegen PR 20 ohne neuen Befund, Standards- und Spec-Review durch, CI auf PR 20 grün (`49afee36`, Windows und macOS). In die Prüfspalte.
