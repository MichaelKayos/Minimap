# 178: Navigation an einer Stelle; Ansichten aus einem Register

**What to build:** Navigation an einer Stelle; Ansichten aus einem Register.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 4.3, Größe L, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 3.3; Review 6, 8.2. **Was:** `navigate(event)` in `stores/view.ts`: erst die Wächter (ungespeicherte Änderungen), dann der Reducer, dann Eintritt und Austritt je Art. Ein Register `Art → { Komponente (nachgeladen), Titel, Symbol, resolves }`; `EnvironmentView.vue` rendert aus `view.kind`. Die vier Watcher mit `flush: 'sync'` (heute 5), das `setTimeout(0)` im Verlauf und das Abfolgen von Aufrufen beim Wiederherstellen entfallen. Dateinavigation (`showFile`, `showFileBeside`, `closeDeletedFiles`, `closeHalf`) verlässt den Store der Terminals. In `docs/architecture.md`: was zum Verlauf gehört (dauerhaft) und was nicht (Scrollen, Schreibmarke, Teiler).

## Abnahmekriterien

- [ ] Kein Aufrufer ändert die Ansicht an `navigate` vorbei (Lint oder Suche); jeder Weg läuft durch die Wächter (Test je Wächter).
- [ ] Eine neue Ansicht braucht drei bis fünf Dateien (im Rezept nachgezählt).
- [ ] Die Tests des Verlaufs laufen ohne echte Zeitgeber.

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
  4. Überschneidung mit 4.4 (workflow-board/55): Drei der vier Watcher mit `flush: 'sync'` und `showFeatures`/`showBoard`/`close` liegen in `stores/workflow.ts`, genau im Teil „Navigation“, den 4.4 auslagert. Reihenfolge festlegen (4.4 zuerst, oder 4.3 setzt die Haken in die neue Datei). Mit 4.1 (app-rahmen/49): `goTo`, `backToGrid` und `showSessionList` in `EnvironmentView.vue`.
- 2026-12-10, entschieden (Koordinator, im Rahmen des Plans): (1) `navigate` bestimmt selbst, welche Felder gehen, und fragt nur bei Ungespeichertem; Wege, die von selbst geschehen (gelöschte Datei, beendete Session, `/clear`), laufen ausdrücklich ohne Frage durch `navigate` – Verhalten wie heute, keine zweite Frage nach dem Löschen (dateien/24). (2) Das Register gilt nur für die Seiten (Archiv, Beendet, Features/Board), ohne Titel und Symbol; reiner Teil unter `frame/`, die Tabelle der Komponenten in einer `.vue` unter `components/frame/`. (3) Kriterium 2 meint eine Seite wie das Archiv. Ein neuer Inhalt eines Feldes braucht einen eigenen Umbau und geht ins Interview nach Welle 5. (4) Reihenfolge: 4.3 setzt fort, wenn 4.4 (workflow-board/55) und 4.1 (app-rahmen/49) zusammengeführt sind; die Watcher und `showFeatures`/`showBoard`/`close` liegen dann im Store, den 4.4 für die Navigation schneidet.
