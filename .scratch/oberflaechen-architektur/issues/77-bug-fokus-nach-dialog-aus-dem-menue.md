# 77: Bug: Nach einem Dialog aus einem Zeilen- oder Plus-Menü liegt der Fokus auf `body`

**What to build:** Wer mit der Tastatur aus ⋯ oder + einen Dialog öffnet und ihn mit Esc schließt, steht danach nirgends: Der Fokus liegt auf `body` statt auf dem Knopf oder der Zeile, aus der das Menü kam.

**Type:** bug

**Status:** needs-triage

## Was passiert

`choose` in `src/renderer/src/components/ui/ContextMenu.vue` meldet erst `close` und führt dann die Wahl aus. `focusMenuOpener` (`src/renderer/src/composables/use-menu-focus.ts`) gibt den Fokus erst nach dem nächsten Zeichnen zurück und lässt es, wenn dann ein Dialog offen ist. Der Dialog merkt sich beim Öffnen den Menüpunkt oder `body`, nicht den Öffner; die Vorgabe aus oberflaechen-architektur/74 greift deshalb nicht.

`focusMenuOpener` nutzen `StudioPanel.vue`, `StudioDesignSystems.vue`, `TabBar.vue` (alle drei über `use-row-menu.ts`), `FeatureRows.vue`, `EpicRow.vue` und `WorktreeList.vue`.

## Was passieren sollte

Nach Esc oder „Abbrechen“ liegt der Fokus auf dem Öffner des Menüs. Öffnet die Wahl keinen Dialog oder wechselt sie die Ansicht, bleibt es wie heute.

## Schritte zum Nachstellen

1. Studio öffnen, an der Zeile eines Designsystems mit der Tastatur ⋯ öffnen.
2. „Duplizieren …“ wählen, den Dialog mit Esc schließen.
3. Mit Tab weitergehen: Der Fokus beginnt am Anfang des Fensters.

Ebenso im Backlog: „Feature bearbeiten …“ aus ⋯ einer Karte.

## Abnahmekriterien

- [ ] Je Komponente oben, deren Menü einen Dialog öffnet, stellt ein Komponententest mit `browserFocus` (`tests/unit/browser-focus.ts`) den Verlust nach: vor der Änderung rot, danach liegt der Fokus auf dem Öffner.
  - Prüfung: standard · Ausgabe vor und nach der Änderung im Kommentar · manual
- [ ] Die Behebung steht an einer Stelle (Menü oder `use-menu-focus.ts`), nicht in jedem Aufrufer.
  - Prüfung: review · Diff ändert die sechs Komponenten nicht für den Fokus · manual
- [ ] Öffnet die Wahl keinen Dialog oder wechselt sie die Ansicht, liegt der Fokus wie vorher.
  - Prüfung: standard · Bestehende Tests der Menüs grün, je Fall ein Test · manual
- [ ] In der App zeigen die Schritte den Fehler nicht mehr, im Studio und im Backlog.
  - Prüfung: standard · Fokus nach Esc je Dialog im Kommentar · manual

## Comments

- 2026-12-25, aus der Freigabeprüfung des App-Rahmens (REL-74, P2, hält nicht auf). Sie sah den Verlust in der App (Linux unter Xvfb) bei „Session zuordnen …“, „Designsystem wählen …“, „Entfernen“ am Prototyp, „Duplizieren …“, „Löschen …“, „DESIGN.md importieren …“, „Dev-URL hinzufügen …“, „Feature bearbeiten …“ und „Epic …“; älter als oberflaechen-architektur/74.
- 2026-12-25, am Code bestätigt auf `68c54c1da`; ein Wegwerf-Komponententest mit „Duplizieren …“ zeigt nach Esc `body`, obwohl ⋯ noch da ist. `TabBar.vue`, `EpicRow.vue` und `WorktreeList.vue` nur gelesen, nicht nachgestellt.
- Vorschlag: den Fokus zuerst an den Öffner geben, dann die Wahl ausführen; der Dialog merkt sich so die richtige Stelle. `SidebarWorkspaceList.vue` und `ShellRowMenu.vue` geben ihn heute schon sofort zurück.
