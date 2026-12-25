# 145: Bug: „Neue Session …“ verlässt eine Seite in einem behaltenen Tab, auch wenn man abbricht

**What to build:** Steht das Studio in einem behaltenen Tab, wechselt „Neue Session …“ zu „Sessions“, bevor der Dialog aufgeht; nach Esc steht man in „Sessions“, und der Fokus liegt auf `body`.

**Type:** bug

**Status:** needs-triage

## Was passiert

`openDialog` in `src/renderer/src/stores/new-session.ts` ruft ohne Anordnung vorn `terminals.leave()`. Im losen Tab bleibt eine Seite dabei stehen. Ist der vordere Tab behalten („Tab behalten“), zeigt `leave` in `src/renderer/src/frame/main-view.ts` das Raster im losen Tab und holt ihn nach vorn. Der Auslöser ist damit weg, und der Dialog hat keine Stelle, an die er den Fokus zurückgeben kann.

Aus dem Studio betrifft das „Neue Session …“ (`StudioPrototypeDesignSystemBar.vue`, Menü und Karten), „Aus Beschreibung …“ und „Prototyp erstellen …“. Der Weg liegt im Store, nicht im Studio: Andere Seiten, die `openDialog` rufen, trifft er ebenso.

## Was passieren sollte

Der Dialog öffnet über der Seite. Erst der Start der Session wechselt die Ansicht (app-rahmen/94); nach Esc oder „Abbrechen“ stehen Seite, Tab und Fokus wie vorher.

## Schritte zum Nachstellen

1. Studio öffnen und im Menü seines Tabs „Tab behalten“ wählen.
2. In der Studio-Liste im Menü ⋯ eines Prototyps „Neue Session …“ wählen.
3. Den Dialog mit Esc schließen: Der Hauptbereich zeigt „Sessions“.

## Abnahmekriterien

- [ ] Ein Test im Store öffnet und schließt den Dialog mit dem Studio in einem behaltenen Tab: vor der Änderung rot, danach sind Seite und vorderer Tab unverändert.
  - Prüfung: standard · Ausgabe vor und nach der Änderung im Kommentar · manual
- [ ] Nach Esc liegt der Fokus auf dem Knopf, der den Dialog öffnete.
  - Prüfung: standard · Komponententest mit `browserFocus` am Knopf der Leiste · manual
- [ ] Der Start der Session zeigt sie dort, wo sie heute erscheint: aus einer Seite, aus dem Raster und mit einem Workspace-Tab vorn.
  - Prüfung: standard · Bestehende Tests zu „Neue Session“ grün, dazu der behaltene Tab · manual
- [ ] In der App zeigen die Schritte den Fehler nicht mehr.
  - Prüfung: standard · Seite und Fokus nach Esc im Kommentar · manual

## Comments

- 2026-12-25, aus der Freigabeprüfung des App-Rahmens (REL-75, P2, hält nicht auf), dort in der App gesehen, älter als oberflaechen-architektur/74.
- 2026-12-25, am Code bestätigt auf `68c54c1da` und eingegrenzt: Ein Wegwerf-Test im Store zeigt nach dem Öffnen `grid`, wenn das Studio in einem behaltenen Tab steht, und weiter `studio`, wenn es im losen Tab steht. Welchen Tab die Prüfung vor sich hatte, sagt ihr Befund nicht; in der App nicht nachgestellt.
- Aus einem Menü geöffnet, geht der Fokus zusätzlich nach oberflaechen-architektur/77 verloren.
