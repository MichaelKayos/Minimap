# 07: Daten des Ziehens aus `explorer/file-drag.ts` in den Rahmen

**What to build:** Das Modul für die Daten beim Ziehen (Dateien, Sessions, Shells, Felder, neue Karten) zieht in den Bereich `frame`, und die Marken der letzten Züge liegen an einer Stelle statt in fünf `let` auf Modulebene.

**Type:** task

**Status:** needs-triage

## Befund

- `src/renderer/src/explorer/file-drag.ts:13`, `:65`, `:66`, `:83`, `:95`: `latest`, `latestSession`, `latestShell`, `latestPane`, `latestNew` sind Zustand auf Modulebene in einem reinen Modul. Er überlebt den Wechsel der Umgebung im selben Fenster und jeden Testfall; Tests können ihn nur über neue Züge überschreiben.
- Nur `src/renderer/src/explorer/explorer-pointer.ts:87` aus dem Explorer nutzt das Modul. Die übrigen Nutzer sind Ablagen und Quellen des Rahmens: `components/frame/EdgeDropZones.vue:11`, `PaneDropZones.vue:14`, `EmptyDropZone.vue:4`, `RightSidebarDrop.vue:4`, `RightSidebarContent.vue:6`, `composables/use-pane-handle.ts:3`, `use-picker-choice.ts:3`, `use-session-tree-drag.ts:2`. Nach der Ordnerregel gehört es in den Bereich, für den es gebaut ist.
- `src/renderer/src/stores/drag.ts:4` hält, was gerade gezogen wird, und importiert die Typen aus `explorer/file-drag.ts`. Zustand des Ziehens steht damit an zwei Stellen.

## Abnahmekriterien

- [ ] Das Modul liegt unter `src/renderer/src/frame/` (Name im Ticket), sein Test gespiegelt unter `tests/unit/renderer/src/frame/`.
  - Prüfung: standard · kein Import von `explorer/file-drag` mehr unter `src/` · manual
- [ ] Die Marken der letzten Züge liegen an einer Stelle mit Besitzer (Store `drag` oder eine Fabrik, die ein Store hält); kein `let` mehr auf Modulebene in diesem Modul.
  - Prüfung: standard · Modul ohne Zustand auf Modulebene, Tests ohne Rücksetzen über Fälle hinweg · manual
- [ ] Ziehen aus Explorer, Raster-Popup, Seitenleiste und Kopfzeile eines Feldes wirkt wie vorher.
  - Prüfung: standard · vier Wege in der echten App gezogen · manual
- [ ] `npm run check` und der E2E-Kern sind grün; `npm run quality:change` meldet nichts Neues.
  - Prüfung: standard · Ergebnis der Läufe im Kommentar · manual

## Comments
