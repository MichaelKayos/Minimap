# 82: Design-Studio: Beiträge nach Maß als Fähigkeiten

**What to build:** Angebot und Vorschläge des Studios kommen als Fähigkeit statt über den Rahmen.

**Type:** task

**Blocked by:** 13, 39, erweiterungen/86

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 6 · Entscheidungen 20, 48, 88

**Anforderungen:** A7, A21

**Umfang** (Tabelle „Ziel je Art von Beitrag“ im Plan):

- `studioOffer` → `design-studio.offer` (einer)
- `studioProposals` → `design-studio.proposals` (einer)
- `panes.devVersionOffer` entfällt: Das Design-Studio bietet ihn an und liest ihn selbst, also ein eigener Import

**Geteilte Dateien:** `src/shared/capabilities/names.ts`, `src/renderer/src/plugins/define.ts`, `frame/plugin-slots.ts`: nur die eigenen Zeilen ändern.

## Abnahmekriterien

- [ ] Die genannten Beiträge sind Fähigkeiten nach dem Muster `design-studio.tabs`, mit `OFFERED_BY: 'core'`; der Bereich liest sie über den Store `capabilities`, nicht über `plugin-slots`.
  - Prüfung: standard · Unit-Test je Fähigkeit: angeboten, gelesen, ohne Anbieter leer · test
- [ ] `plugins/define.ts` und `frame/plugin-slots.ts` enthalten die alten Arten nicht mehr; `docs/breaking-changes.md` nennt den Wechsel.
  - Prüfung: standard · `git grep` nach den alten Namen ohne Treffer · manual
- [ ] Angebot, Vorschläge und der Hinweis auf eine neue Version im Browser verhalten sich wie vorher.
  - Prüfung: standard · Bestehende Tests grün; E2E `--affected` · test
- [ ] Gegenüber `main` ist keine `expect(`-Zeile und keine Eingabe eines Falls in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen.
  - Prüfung: standard · `git diff main -- tests` zeigt keine entfernte oder geänderte `expect(`-Zeile oder Eingabe · manual

## Comments

- 2026-12-25, aus Ticket 62 geteilt (Ticket 13).
