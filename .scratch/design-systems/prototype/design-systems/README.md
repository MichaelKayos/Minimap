# Clickdummy Designsysteme

Runde 2 (nach Impeccable-Review mit Verbesserungs- und Polierdurchgang) zu [Ticket 02](../../issues/02-clickdummy-designsysteme.md), nach D1–D26 der [Spec](../../spec.md).

Starten: `npm run clickdummy -- design-systems/design-systems` (Neuladen), statisch `npm run clickdummy:build -- design-systems/design-systems`, dann [dist/clickdummy.html](dist/clickdummy.html).

## Durchklicken

1. [Designsystem mit Prototypen](dist/clickdummy.html#start): „Kundenportal“ ist Standard; Zeile und Leiste zeigen Session und „4 geändert“ bzw. „4 nicht übernommen“. Rechts „Prototypen (5)“, nach Zustand sortiert, je Zeile „Übernehmen“.
2. [Auf alle übernehmen: Vorschau](dist/clickdummy.html#vorschau): je Prototyp senden, einreihen, fortsetzen und senden oder ohne Session; „3 Aufträge senden“ stellt zu, danach steht das Ergebnis („2 gesendet · 1 wartet · 1 ohne Session“). „Rechnungen“ steht nach etwa 2 s wieder auf „Aktuell“.
3. [Prototyp mit „Designsystem geändert“](dist/clickdummy.html#geaendert): Leiste über der Seite mit „Ignorieren“ (danach „Rückgängig“) und „Übernehmen“ (Vorschau); „Wählen …“ öffnet „Designsystem wählen“.
4. [Tokens warten](dist/clickdummy.html#tokens): „Übersicht“, deren Session dich braucht (D23).
5. [Prototyp ohne Designsystem](dist/clickdummy.html#ohne) und [Designsystem wählen](dist/clickdummy.html#waehlen) (D11).
6. Plus an „Designsysteme“: [Aus Beschreibung](dist/clickdummy.html#beschreibung) und [Aus dem Projekt ableiten](dist/clickdummy.html#ableiten) öffnen „Neue Session“ mit vorbelegtem Startauftrag (er folgt Name und Beschreibung, bis man ihn selbst ändert); [Importieren](dist/clickdummy.html#importieren), [Duplizieren](dist/clickdummy.html#duplizieren).
7. „Nicht eingerichtet“: [DESIGN.md einrichten](dist/clickdummy.html#einrichten) mit „Verknüpfen“ vorgewählt (D13).
8. [Ideenschritt](dist/clickdummy.html#idee) mit Auswahl „Designsystem“; [zu groß](dist/clickdummy.html#idee&zugross) (D12, D19).
9. [Löschen mit Umhängen](dist/clickdummy.html#loeschen) (D15); am Standard ist „Löschen …“ im Menü gesperrt.

Randfälle im Panel: [Tokens ungültig und Worktree](dist/clickdummy.html#start&ungueltig&worktree), [Wurzel-DESIGN.md verknüpft](dist/clickdummy.html#start&verknuepft), [sehr langer Name](dist/clickdummy.html#start&lang), [keine Designsysteme](dist/clickdummy.html#start&leer), [erster Start mit Prototypen](dist/clickdummy.html#start&nurprototypen), [Last: 15 Designsysteme, 40 Prototypen](dist/clickdummy.html#start&last). Breiten: ab 1500 px Seite, Spalte und Session nebeneinander; darunter teilen sich Chat, Rückmeldungen und Prototypen die rechte Leiste; unter 1240 px klappt die linke Seitenleiste ein (Knopf links in der Tableiste).

## Was echt ist und was nicht

- Echt aus der App: Stile, `StudioPrototypeRow`, `ContextMenu`, `ModalDialog` mit `studio-dialog.css`, `AppIcon`, Statusfarben und -wörter, vorhandene Texte des Katalogs.
- Entwurf (zieht beim Bau nach `src/renderer/src/components/studio/`): `DesignSystemSection.vue`, `DesignSystemBar.vue`, `DesignSystemColumn.vue`, `ApplyPreview.vue`, `DesignSystemDialogs.vue`, `IdeaStep.vue` (Auswahl für den echten Ideenschritt), `SegmentTabs.vue` (Reiter mit Pfeiltasten; beim Bau besser `StudioSidebarTabs` verallgemeinern). Neue Texte in `texte.ts` (de, en), beim Bau in den Katalog.
- Nachgebildet: der Rahmen (`Studio.vue`), die Gastseite (`GuestPage.vue`, im Studio eine WebContentsView), die Session in der rechten Seitenleiste (`SessionPane.vue`, Terminal simuliert), Daten und Zustellung (`model.ts`). Schreibzugriffe stehen im Protokoll des Panels.
- Abweichung: Die Rückmeldungen sind eine schlichte Liste, nicht die echte `StudioNotesColumn`; der Rahmen hat keinen Ribbon. Interview, „Idee ausprobieren“ und „Research“ oben in der Seitenleiste stehen nur für ihre Höhe da. `StudioPrototypeRow` zeigt noch kein „Designsystem geändert“ (offene Frage R6).
