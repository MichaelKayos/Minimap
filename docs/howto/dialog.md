# Dialog

Jeder Dialog baut auf `src/renderer/src/components/ui/ModalDialog.vue` (user-interface/03, Commit 2d5b83e8): ein `<dialog>` in der obersten Ebene, angemeldet im Stapel der Overlays (`src/renderer/src/stores/overlays.ts`), sodass Esc nur das oberste schließt. Ein Kürzel zum Öffnen ist ein Befehl im Register, ausgeführt über `useKeys` (`src/renderer/src/composables/use-keys.ts`) oder als Menübefehl; eigene Tasten am Fenster über `useWindowKey` nur in den Eingabefeldern aus `ownWindowKeys` (`eslint.config.js`).

Welcher Dialog offen ist, ist ein Zustand: `open` in `src/renderer/src/stores/dialogs.ts`, eine Vereinigung (`OpenDialog`, app-rahmen/52). Höchstens einer ist offen; `show` öffnet nur, wenn kein anderer offen ist und keine Rückfrage wartet, und die Suche macht jedem Platz. Ein neuer Dialog ist darum ein Eintrag in `OpenDialog` (die des Boards in `BoardDialog`), ohne Zeile Ausschluss gegen andere. Im Stapel der Overlays steht er, sobald `open` gesetzt ist, auch während seine Komponente nachlädt. Wer wissen will, ob ein Dialog offen ist, fragt den Stapel (`overlays.has('dialog')`), nicht das DOM (Lint `dialogQuery` in `eslint.config.js`).

Fragt ein Dialog nur Ja oder Nein, ist er keine eigene Komponente: `dialogs.confirm({ title, body, action, destructive })` gibt ein `Promise<boolean>` und zeigt `src/renderer/src/components/dialogs/ConfirmDialog.vue` über dem offenen Dialog (Vorbild: die Rückfrage vor dem Beenden einer Session in `follow()` von `dialogs.ts`).

Beispiele: „Umbenennen“ (`src/renderer/src/components/dialogs/RenameDialog.vue`, offen über `{ kind: 'rename' }`); „Projekt einrichten …“ mit Menüeintrag (Commit ed44c153, app-rahmen/22; heute `src/renderer/src/components/setup/ProjectSetup.vue`, offen über ein `ref` in der Komponente); die Suche der App mit Menü und Kürzel (`{ kind: 'app-search' }`, `openAppSearch` in `src/renderer/src/stores/dialogs.ts`).

## Dateien in dieser Reihenfolge

1. Texte: `src/shared/i18n/de/sessionDialogs.ts` und `src/shared/i18n/en/sessionDialogs.ts` (oder der Bereich, zu dem der Dialog gehört). Titel, Knöpfe, Fehler.
2. Komponente, etwa `src/renderer/src/components/dialogs/RenameDialog.vue`: `<ModalDialog @close="…">` mit Überschrift (`aria-labelledby`), Ereignis `close`. `busy` hält ihn offen, solange etwas läuft; `once` für eine Rückfrage. Logik, die sich ohne DOM prüfen lässt, in ein reines Modul im Ordner des Bereichs (siehe Ordnerregel der Oberfläche in `docs/architecture.md`).
3. Wer ihn öffnet, eins von beiden:
   - Andere Teile müssen wissen, ob er offen ist, oder er darf nicht über einem anderen aufgehen: ein Eintrag in `OpenDialog` in `src/renderer/src/stores/dialogs.ts`, geöffnet mit `dialogs.show({ kind: … })`, geschlossen mit `dialogs.close()`. Eingebaut in `src/renderer/src/components/dialogs/EnvironmentDialogs.vue` als `v-else-if="open?.kind === …"`; ein Dialog des Boards in `BoardDialog`, geöffnet mit `workflowDialogs.show`, eingebaut in `src/renderer/src/components/workflow/WorkflowView.vue`. Wechselt ein Dialog in einen anderen, schließt er erst sich selbst (Vorbild „Einstellen …“ in `EditFeatureDialog.vue`).
   - Sonst: ein `ref` in der Komponente, die ihn zeigt (Vorbild `src/renderer/src/components/setup/ProjectSetup.vue`).
   - Muss der Dialog auch im Fenster der Startseite gehen, wo `EnvironmentDialogs.vue` fehlt: Einbau in `src/renderer/src/App.vue` und dort den Handler mit `followCommands` anmelden (Vorbild „Tastenkürzel“: `KeyOverviewDialog.vue`, `followCommands({ 'key-overview': … })`).
4. Auslöser: Knopf in einer Komponente, oder ein Menübefehl nach [Menübefehl mit Kürzel](menuebefehl-mit-kuerzel.md), Weg ans Fenster; den Handler meldet der Store in `follow()` an (Vorbild `followCommands({ 'file-search': () => void openAppSearch('files') })` in `src/renderer/src/stores/dialogs.ts`).
5. Ändert der Dialog Daten: Anfrage nach [Anfrage oder Ereignis hinzufügen](anfrage-oder-ereignis.md), aufgerufen im Store, nicht in der Komponente.

## Tests

- Komponente unter `tests/unit/renderer/src/components/dialogs/` mit `mountWithApp` aus `tests/unit/mount.ts`; Fokus nach dem Öffnen und `:modal` prüft happy-dom nicht, das bleibt E2E ([ADR 0010](../adr/0010-komponententests-mit-happy-dom.md)).
- Sperren im Store: `tests/unit/renderer/src/stores/` (Vorbild für den Stapel: `tests/unit/renderer/src/stores/overlays.test.ts`).
- Ablauf im E2E als Journey nach [E2E-Journey](e2e-journey.md), etwa `tests/e2e/jobs/03-mit-einer-session-arbeiten/session-umbenennen.e2e.mjs`.

Dateien ohne Tests: Dialog mit Knopf 4 (Texte zweifach, Komponente, Eltern mit `ref` und Knopf) bis 6 (Eintrag in `OpenDialog`, Einbau in `src/renderer/src/components/dialogs/EnvironmentDialogs.vue`, Knopf woanders). Mit Menüeintrag und Kürzel: 4 Dateien des Menübefehls (Register, Titel zweifach, der Store mit dem Handler) und 4 des Dialogs (Texte zweifach, Komponente, Einbau; der Store ist schon gezählt), also 8, dazu die feste Liste in 1 Testdatei (nachgezählt in app-rahmen/49 und app-rahmen/52; vorher 12). Seit app-rahmen/52 ohne Zeile Ausschluss: Der Eintrag in `OpenDialog` ist eine Zeile. Eine Rückfrage über `confirm` braucht keine Komponente und keinen Einbau: mit Menüeintrag und Kürzel 6 (Register, Titel zweifach, Store mit dem Handler, der `confirm` ruft, Texte zweifach), ohne Menü 3. Entschieden am 10. Dezember 2026 (Plan Politur, Gespräch nach Welle 5): 8 Dateien mit eigener Komponente sind in Ordnung, als Rückfrage über `confirm` 6.
